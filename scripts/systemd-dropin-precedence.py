#!/usr/bin/env python3
"""Systemd drop-in last-wins merge, archive, and restore.

Permanent protection against release-specific drop-in filenames that sort
after a newer overlay (the zz-rc-c8a75184 vs zz-rc-post135 failure).

Canonical active-release files:
  zzz-active-release.conf
  zzz-active-release-worker.conf

zzz- sorts after every zz-* name, so even a leftover zz-* cannot win.

Files that set WorkingDirectory/ExecStart are archived out of the live
drop-in directory. Files that only adjust network/security (no WD) stay.

Live /etc/systemd/system/celeventic*.service.d paths require --allow-live.
CI (GITHUB_ACTIONS/CI) always refuses live mutation. apply() snapshots
into archive/pre-apply before changing anything. restore() snapshots
current drop-ins into <snapshot>.pre-restore first. apply and restore
share an exclusive flock keyed on the web+worker directories (never
inside the drop-in dir). Archive/out destinations cannot be under
/etc/systemd, even with --allow-live.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import sys
from pathlib import Path

CANONICAL_WEB = "zzz-active-release.conf"
CANONICAL_WORKER = "zzz-active-release-worker.conf"
KEEP_WITHOUT_WD = frozenset({"network.conf"})
LIVE_DROPIN_PREFIXES = (
    "/etc/systemd/system/celeventic.service.d",
    "/etc/systemd/system/celeventic-worker.service.d",
)
SYSTEMD_ROOT = "/etc/systemd"


def canonical_abs(path: Path) -> str:
    """Absolute path with macOS /private/etc mapped back to /etc.

    Darwin resolves /etc to /private/etc. Comparing only the resolved form
    would miss the live systemd prefixes and then try to create them.
    """
    resolved = str(path.expanduser().resolve())
    if resolved == "/private/etc" or resolved.startswith("/private/etc/"):
        return "/etc" + resolved[len("/private/etc") :]
    return resolved


def parse_dropin(text: str) -> dict:
    wd = None
    exec_start = None
    env_files: list[str] = []
    env_kv: dict[str, str] = {}
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or line.startswith("["):
            continue
        if line.startswith("WorkingDirectory="):
            wd = line.split("=", 1)[1]
        elif line == "ExecStart=":
            exec_start = ""
        elif line.startswith("ExecStart="):
            exec_start = line.split("=", 1)[1]
        elif line.startswith("EnvironmentFile="):
            env_files.append(line.split("=", 1)[1])
        elif line.startswith("Environment="):
            val = line.split("=", 1)[1]
            if "=" in val:
                k, v = val.split("=", 1)
                env_kv[k] = v
    return {
        "WorkingDirectory": wd,
        "ExecStart": exec_start,
        "EnvironmentFiles": env_files,
        "Environment": env_kv,
        "sets_runtime": bool(wd or exec_start),
    }


def resolve_existing_path(raw: str | Path) -> Path:
    path = Path(raw).expanduser()
    if ".." in path.parts:
        raise SystemExit(f"refusing path with '..': {raw}")
    return path.resolve()


def is_live_systemd_path(path: Path) -> bool:
    resolved = canonical_abs(path)
    for prefix in LIVE_DROPIN_PREFIXES:
        if resolved == prefix or resolved.startswith(prefix + "/"):
            return True
    return resolved.startswith("/etc/systemd/system/celeventic")


def is_under_systemd(path: Path) -> bool:
    resolved = canonical_abs(path)
    return resolved == SYSTEMD_ROOT or resolved.startswith(SYSTEMD_ROOT + "/")


def ci_forbids_live() -> bool:
    return os.environ.get("GITHUB_ACTIONS") == "true" or os.environ.get("CI") == "true"


def assert_paths_allowed(paths: list[Path], allow_live: bool) -> None:
    live = [p for p in paths if is_live_systemd_path(p)]
    if ci_forbids_live() and (allow_live or live):
        raise SystemExit("CI must not mutate production systemd drop-ins")
    if live and not allow_live:
        raise SystemExit(
            "refusing live systemd drop-in path without --allow-live: "
            + ", ".join(str(p) for p in live)
        )


def assert_destination_not_systemd(path: Path, label: str) -> Path:
    """Archive, snapshot output, and lock files must never land in systemd."""
    raw = Path(path).expanduser()
    if ".." in raw.parts:
        raise SystemExit(f"refusing path with '..': {path}")
    resolved = raw.resolve()
    if is_under_systemd(resolved):
        raise SystemExit(f"refusing {label} inside systemd: {resolved}")
    return resolved


def lock_path_for(web_dir: Path, worker_dir: Path) -> Path:
    digest = hashlib.sha256(
        f"{web_dir.resolve()}\0{worker_dir.resolve()}".encode("utf-8")
    ).hexdigest()
    root = Path(os.environ.get("TMPDIR") or "/tmp") / "celeventic-dropin-locks"
    return root / f"{digest}.lock"


def acquire_lock(lock_path: Path):
    import fcntl

    lock_path.parent.mkdir(parents=True, exist_ok=True)
    handle = open(lock_path, "w", encoding="utf-8")
    try:
        fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        handle.close()
        raise SystemExit(f"another drop-in operation holds {lock_path}")
    handle.write(str(os.getpid()))
    handle.flush()
    return handle


def list_dropins(directory: Path) -> list[Path]:
    if not directory.is_dir():
        return []
    return sorted(p for p in directory.iterdir() if p.is_file() and p.suffix == ".conf")


def merge_dir(directory: Path) -> dict:
    """Lexical last-wins merge matching systemd drop-in processing."""
    wd = None
    exec_start = None
    env_files: list[str] = []
    env_kv: dict[str, str] = {}
    names: list[str] = []
    for path in list_dropins(directory):
        names.append(path.name)
        parsed = parse_dropin(path.read_text(encoding="utf-8", errors="replace"))
        if parsed["WorkingDirectory"] is not None:
            wd = parsed["WorkingDirectory"]
        if parsed["ExecStart"] is not None:
            exec_start = parsed["ExecStart"]
        env_files.extend(parsed["EnvironmentFiles"])
        env_kv.update(parsed["Environment"])
    return {
        "WorkingDirectory": wd or "",
        "ExecStart": exec_start or "",
        "EnvironmentFiles": env_files,
        "Environment": env_kv,
        "files": names,
    }


def snapshot_dirs(web_dir: Path, worker_dir: Path, dest: Path) -> None:
    dest = assert_destination_not_systemd(dest, "snapshot output")
    dest.mkdir(parents=True, exist_ok=True)
    web_dest = dest / "web"
    worker_dest = dest / "worker"
    if web_dest.exists():
        shutil.rmtree(web_dest)
    if worker_dest.exists():
        shutil.rmtree(worker_dest)
    if web_dir.is_dir():
        shutil.copytree(web_dir, web_dest)
    else:
        web_dest.mkdir()
    if worker_dir.is_dir():
        shutil.copytree(worker_dir, worker_dest)
    else:
        worker_dest.mkdir()
    (dest / "MANIFEST.json").write_text(
        json.dumps(
            {
                "web": [p.name for p in list_dropins(web_dest)],
                "worker": [p.name for p in list_dropins(worker_dest)],
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )


def restore_dirs(
    web_dir: Path,
    worker_dir: Path,
    snapshot: Path,
    pre_restore: Path | None = None,
) -> None:
    web_src = snapshot / "web"
    worker_src = snapshot / "worker"
    if not web_src.is_dir() or not worker_src.is_dir():
        raise SystemExit(f"incomplete drop-in snapshot {snapshot}")
    if pre_restore is not None:
        pre_restore = assert_destination_not_systemd(pre_restore, "pre-restore snapshot")
        snapshot_dirs(web_dir, worker_dir, pre_restore)
    web_dir.mkdir(parents=True, exist_ok=True)
    worker_dir.mkdir(parents=True, exist_ok=True)
    for live, src in ((web_dir, web_src), (worker_dir, worker_src)):
        for existing in list_dropins(live):
            existing.unlink()
        for item in src.iterdir():
            if item.is_file() and item.suffix == ".conf":
                shutil.copy2(item, live / item.name)


def archive_runtime_dropins(directory: Path, archive_dir: Path, keep: set[str]) -> list[str]:
    archive_dir.mkdir(parents=True, exist_ok=True)
    moved: list[str] = []
    for path in list_dropins(directory):
        if path.name in keep:
            continue
        parsed = parse_dropin(path.read_text(encoding="utf-8", errors="replace"))
        if parsed["sets_runtime"] or path.name not in KEEP_WITHOUT_WD:
            shutil.copy2(path, archive_dir / path.name)
            path.unlink()
            moved.append(path.name)
    return moved


def install_canonical(directory: Path, source: Path, canonical_name: str) -> None:
    dest = directory / canonical_name
    shutil.copy2(source, dest)
    dest.chmod(0o644)


def apply_release(
    web_dir: Path,
    worker_dir: Path,
    web_src: Path,
    worker_src: Path,
    archive_root: Path,
    keep: set[str] | None = None,
) -> dict:
    keep = set(keep or KEEP_WITHOUT_WD)
    archive_root = assert_destination_not_systemd(archive_root, "archive")
    archive_root.mkdir(parents=True, exist_ok=True)
    snapshot_dirs(web_dir, worker_dir, archive_root / "pre-apply")
    moved_web = archive_runtime_dropins(web_dir, archive_root / "web", keep)
    moved_worker = archive_runtime_dropins(worker_dir, archive_root / "worker", keep)
    install_canonical(web_dir, web_src, CANONICAL_WEB)
    install_canonical(worker_dir, worker_src, CANONICAL_WORKER)
    web = merge_dir(web_dir)
    worker = merge_dir(worker_dir)
    result = {
        "archived_web": moved_web,
        "archived_worker": moved_worker,
        "web": web,
        "worker": worker,
        "canonical_web": CANONICAL_WEB,
        "canonical_worker": CANONICAL_WORKER,
        "pre_apply_snapshot": str(archive_root / "pre-apply"),
    }
    (archive_root / "APPLY.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return result


def simulate(
    web_dir: Path,
    worker_dir: Path,
    web_src: Path,
    worker_src: Path,
    keep: set[str] | None = None,
) -> dict:
    import tempfile

    with tempfile.TemporaryDirectory(prefix="dropin-sim-") as tmp:
        tmp_path = Path(tmp)
        sim_web = tmp_path / "web"
        sim_worker = tmp_path / "worker"
        shutil.copytree(web_dir, sim_web)
        shutil.copytree(worker_dir, sim_worker)
        return apply_release(
            sim_web, sim_worker, web_src, worker_src, tmp_path / "archive", keep
        )


def assert_effective(merged: dict, expect_wd: str, expect_exec_substr: str, label: str) -> None:
    wd = merged.get("WorkingDirectory") or ""
    exe = merged.get("ExecStart") or ""
    errs = []
    if wd != expect_wd:
        errs.append(f"{label} WorkingDirectory={wd!r} expected {expect_wd!r}")
    if expect_exec_substr not in exe:
        errs.append(f"{label} ExecStart={exe!r} missing {expect_exec_substr!r}")
    files = merged.get("files") or []
    if files:
        last = files[-1]
        if not last.startswith("zzz-"):
            errs.append(f"{label} last drop-in {last} is not canonical zzz-*")
    if errs:
        raise SystemExit("effective config mismatch:\n  " + "\n  ".join(errs))


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Systemd drop-in precedence helper")
    p.add_argument(
        "--allow-live",
        action="store_true",
        help="Permit /etc/systemd/system/celeventic*.service.d (never in CI)",
    )
    sub = p.add_subparsers(dest="cmd", required=True)

    m = sub.add_parser("merge")
    m.add_argument("directory")

    s = sub.add_parser("snapshot")
    s.add_argument("--web-dir", required=True)
    s.add_argument("--worker-dir", required=True)
    s.add_argument("--out", required=True)

    r = sub.add_parser("restore")
    r.add_argument("--web-dir", required=True)
    r.add_argument("--worker-dir", required=True)
    r.add_argument("--snapshot", required=True)

    a = sub.add_parser("apply")
    a.add_argument("--web-dir", required=True)
    a.add_argument("--worker-dir", required=True)
    a.add_argument("--web-src", required=True)
    a.add_argument("--worker-src", required=True)
    a.add_argument("--archive", required=True)
    a.add_argument("--keep", action="append", default=["network.conf"])

    sim = sub.add_parser("simulate")
    sim.add_argument("--web-dir", required=True)
    sim.add_argument("--worker-dir", required=True)
    sim.add_argument("--web-src", required=True)
    sim.add_argument("--worker-src", required=True)
    sim.add_argument("--expect-web-wd")
    sim.add_argument("--expect-worker-wd")
    sim.add_argument("--expect-web-exec")
    sim.add_argument("--expect-worker-exec")
    sim.add_argument("--keep", action="append", default=["network.conf"])

    args = p.parse_args(argv)

    if args.cmd == "merge":
        directory = resolve_existing_path(args.directory)
        assert_paths_allowed([directory], args.allow_live)
        print(json.dumps(merge_dir(directory), indent=2))
        return 0
    if args.cmd == "snapshot":
        web_dir = resolve_existing_path(args.web_dir)
        worker_dir = resolve_existing_path(args.worker_dir)
        out = assert_destination_not_systemd(Path(args.out), "snapshot output")
        assert_paths_allowed([web_dir, worker_dir], args.allow_live)
        snapshot_dirs(web_dir, worker_dir, out)
        print(f"snapshot {out}")
        return 0
    if args.cmd == "restore":
        web_dir = resolve_existing_path(args.web_dir)
        worker_dir = resolve_existing_path(args.worker_dir)
        snapshot = resolve_existing_path(args.snapshot)
        assert_paths_allowed([web_dir, worker_dir], args.allow_live)
        assert_destination_not_systemd(snapshot, "restore snapshot")
        pre_restore = assert_destination_not_systemd(
            snapshot.parent / f"{snapshot.name}.pre-restore",
            "pre-restore snapshot",
        )
        lock = acquire_lock(lock_path_for(web_dir, worker_dir))
        try:
            restore_dirs(web_dir, worker_dir, snapshot, pre_restore=pre_restore)
        finally:
            lock.close()
        print(f"restored from {snapshot}")
        return 0
    if args.cmd == "apply":
        web_dir = resolve_existing_path(args.web_dir)
        worker_dir = resolve_existing_path(args.worker_dir)
        web_src = resolve_existing_path(args.web_src)
        worker_src = resolve_existing_path(args.worker_src)
        archive = assert_destination_not_systemd(Path(args.archive), "archive")
        assert_paths_allowed([web_dir, worker_dir], args.allow_live)
        lock = acquire_lock(lock_path_for(web_dir, worker_dir))
        try:
            result = apply_release(
                web_dir,
                worker_dir,
                web_src,
                worker_src,
                archive,
                set(args.keep),
            )
        finally:
            lock.close()
        print(json.dumps(result, indent=2))
        return 0
    if args.cmd == "simulate":
        web_dir = resolve_existing_path(args.web_dir)
        worker_dir = resolve_existing_path(args.worker_dir)
        web_src = resolve_existing_path(args.web_src)
        worker_src = resolve_existing_path(args.worker_src)
        assert_paths_allowed([web_dir, worker_dir], args.allow_live)
        result = simulate(
            web_dir,
            worker_dir,
            web_src,
            worker_src,
            set(args.keep),
        )
        if args.expect_web_wd:
            assert_effective(result["web"], args.expect_web_wd, args.expect_web_exec or "", "web")
        if args.expect_worker_wd:
            assert_effective(
                result["worker"], args.expect_worker_wd, args.expect_worker_exec or "", "worker"
            )
        print(json.dumps(result, indent=2))
        return 0
    return 2


if __name__ == "__main__":
    sys.exit(main())
