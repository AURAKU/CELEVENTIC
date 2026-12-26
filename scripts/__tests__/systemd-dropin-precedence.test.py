#!/usr/bin/env python3
"""Isolated tests: zz-rc-c8a75184 vs zz-rc-post135, canonical zzz-active, rollback."""
from __future__ import annotations

import importlib.util
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "dropin_prec", ROOT / "systemd-dropin-precedence.py"
)
mod = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(mod)

STAGE = (
    "/home/celeadmin/apps/celeventic-production-runtime-ynOItd0kNsKGxdIM3g4j6/"
    "verified-20261225T115200Z/runtime-integration-c8a751845cf9-ynOItd0kNsKGxdIM3g4j6"
)
PREV = (
    "/home/celeadmin/apps/celeventic-production-runtime-MT04Onri4USEUSIRUw1ot/"
    "verified-20261225T022233Z/runtime-integration-26e166bbc5d2-MT04Onri4USEUSIRUw1ot"
)

C8A_WEB = f"""[Service]
WorkingDirectory={STAGE}
ExecStart=
ExecStart=/usr/bin/env PORT=3001 HOST=127.0.0.1 HOSTNAME=127.0.0.1 /usr/bin/bash start-runtime.sh
"""
POST_WEB = f"""[Service]
WorkingDirectory={PREV}
ExecStart=
ExecStart=/usr/bin/env PORT=3001 HOST=127.0.0.1 HOSTNAME=127.0.0.1 /usr/bin/bash start-runtime.sh
"""
C8A_WORKER = f"""[Service]
WorkingDirectory={STAGE}
ExecStart=
ExecStart={STAGE}/node_modules/.bin/tsx scripts/video-jobs-worker.ts
"""
POST_WORKER = f"""[Service]
WorkingDirectory={PREV}
ExecStart=
ExecStart={PREV}/node_modules/.bin/tsx scripts/video-jobs-worker.ts
"""
NETWORK = """[Service]
IPAddressDeny=
IPAddressAllow=
"""
CANON_WEB = f"""[Service]
WorkingDirectory={STAGE}
EnvironmentFile=/home/celeadmin/apps/celeventic-production/.env
EnvironmentFile=/home/celeadmin/backups/gate-a-runtime.env
EnvironmentFile=/home/celeadmin/backups/gate-b-runtime.env
EnvironmentFile=/home/celeadmin/backups/payment-runtime.env
Environment=UPLOAD_DIR=/home/celeadmin/apps/celeventic-production/public/uploads
ExecStart=
ExecStart=/usr/bin/env PORT=3001 HOST=127.0.0.1 HOSTNAME=127.0.0.1 /usr/bin/bash start-runtime.sh
"""
CANON_WORKER = f"""[Service]
WorkingDirectory={STAGE}
EnvironmentFile=/home/celeadmin/apps/celeventic-production/.env
EnvironmentFile=/home/celeadmin/backups/gate-b-runtime.env
EnvironmentFile=/home/celeadmin/backups/payment-runtime.env
Environment=UPLOAD_DIR=/home/celeadmin/apps/celeventic-production/public/uploads
ExecStart=
ExecStart={STAGE}/node_modules/.bin/tsx scripts/video-jobs-worker.ts
"""


class DropinPrecedenceTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="dropin-test-"))
        self.web = self.tmp / "web"
        self.worker = self.tmp / "worker"
        self.web.mkdir()
        self.worker.mkdir()
        (self.web / "network.conf").write_text(NETWORK)
        (self.web / "gate-a-release-a.conf").write_text(
            "[Service]\nWorkingDirectory=/old-gate-a\nExecStart=\nExecStart=/usr/bin/bash start-runtime.sh\n"
        )
        (self.web / "zz-rc-c8a75184.conf").write_text(C8A_WEB)
        (self.web / "zz-rc-post135.conf").write_text(POST_WEB)
        (self.worker / "zz-rc-c8a75184-worker.conf").write_text(C8A_WORKER)
        (self.worker / "zz-rc-post135-worker.conf").write_text(POST_WORKER)
        self.src_web = self.tmp / "zzz-active-release.conf"
        self.src_worker = self.tmp / "zzz-active-release-worker.conf"
        self.src_web.write_text(CANON_WEB)
        self.src_worker.write_text(CANON_WORKER)

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_lexicographic_post135_overrides_c8a75184(self) -> None:
        web = mod.merge_dir(self.web)
        worker = mod.merge_dir(self.worker)
        self.assertEqual(web["WorkingDirectory"], PREV)
        self.assertEqual(worker["WorkingDirectory"], PREV)
        self.assertIn("start-runtime.sh", web["ExecStart"])
        self.assertTrue(worker["ExecStart"].endswith("scripts/video-jobs-worker.ts"))
        self.assertLess("zz-rc-c8a75184.conf", "zz-rc-post135.conf")
        self.assertLess("zz-rc-post135.conf", "zzz-active-release.conf")

    def test_canonical_apply_wins_and_archives_superseded(self) -> None:
        archive = self.tmp / "archive"
        result = mod.apply_release(
            self.web, self.worker, self.src_web, self.src_worker, archive
        )
        self.assertEqual(result["web"]["WorkingDirectory"], STAGE)
        self.assertEqual(result["worker"]["WorkingDirectory"], STAGE)
        self.assertIn("start-runtime.sh", result["web"]["ExecStart"])
        self.assertIn(STAGE, result["worker"]["ExecStart"])
        self.assertEqual(result["web"]["files"][-1], "zzz-active-release.conf")
        self.assertEqual(result["worker"]["files"][-1], "zzz-active-release-worker.conf")
        self.assertTrue((self.web / "network.conf").is_file())
        self.assertFalse((self.web / "zz-rc-post135.conf").exists())
        self.assertFalse((self.web / "zz-rc-c8a75184.conf").exists())
        self.assertTrue((archive / "web" / "zz-rc-post135.conf").is_file())
        self.assertTrue((archive / "web" / "zz-rc-c8a75184.conf").is_file())
        self.assertIn(
            "/home/celeadmin/backups/payment-runtime.env",
            result["web"]["EnvironmentFiles"],
        )
        self.assertEqual(
            result["web"]["Environment"].get("UPLOAD_DIR"),
            "/home/celeadmin/apps/celeventic-production/public/uploads",
        )

    def test_rollback_restores_previous_effective_wd(self) -> None:
        snap = self.tmp / "snap"
        archive = self.tmp / "archive"
        mod.snapshot_dirs(self.web, self.worker, snap)
        before_web = mod.merge_dir(self.web)
        before_worker = mod.merge_dir(self.worker)
        self.assertEqual(before_web["WorkingDirectory"], PREV)
        mod.apply_release(self.web, self.worker, self.src_web, self.src_worker, archive)
        self.assertEqual(mod.merge_dir(self.web)["WorkingDirectory"], STAGE)
        mod.restore_dirs(self.web, self.worker, snap)
        after_web = mod.merge_dir(self.web)
        after_worker = mod.merge_dir(self.worker)
        self.assertEqual(after_web["WorkingDirectory"], before_web["WorkingDirectory"])
        self.assertEqual(after_worker["WorkingDirectory"], before_worker["WorkingDirectory"])
        self.assertEqual(after_web["ExecStart"], before_web["ExecStart"])
        self.assertEqual(after_worker["ExecStart"], before_worker["ExecStart"])
        self.assertTrue((self.web / "zz-rc-post135.conf").is_file())
        self.assertFalse((self.web / "zzz-active-release.conf").exists())
        self.assertTrue((self.web / "network.conf").is_file())

    def test_simulate_does_not_mutate_live_dirs(self) -> None:
        names_before = sorted(p.name for p in self.web.iterdir())
        result = mod.simulate(self.web, self.worker, self.src_web, self.src_worker)
        self.assertEqual(result["web"]["WorkingDirectory"], STAGE)
        self.assertEqual(sorted(p.name for p in self.web.iterdir()), names_before)
        self.assertEqual(mod.merge_dir(self.web)["WorkingDirectory"], PREV)

    def test_apply_writes_pre_apply_snapshot(self) -> None:
        archive = self.tmp / "archive"
        result = mod.apply_release(
            self.web, self.worker, self.src_web, self.src_worker, archive
        )
        pre = archive / "pre-apply"
        self.assertTrue((pre / "MANIFEST.json").is_file())
        self.assertTrue((pre / "web" / "network.conf").is_file())
        self.assertTrue((pre / "web" / "zz-rc-post135.conf").is_file())
        self.assertIn("pre-apply", result["pre_apply_snapshot"])

    def test_refuses_parent_directory_segments(self) -> None:
        with self.assertRaises(SystemExit):
            mod.resolve_existing_path("/tmp/safe/../etc/systemd")

    def test_refuses_live_systemd_without_allow_live(self) -> None:
        live = "/etc/systemd/system/celeventic.service.d"
        self.assertTrue(mod.is_live_systemd_path(Path(live)))
        saved_ci = os.environ.pop("CI", None)
        saved_gha = os.environ.pop("GITHUB_ACTIONS", None)
        try:
            with self.assertRaises(SystemExit) as ctx:
                mod.main(
                    [
                        "apply",
                        "--web-dir",
                        live,
                        "--worker-dir",
                        "/etc/systemd/system/celeventic-worker.service.d",
                        "--web-src",
                        str(self.src_web),
                        "--worker-src",
                        str(self.src_worker),
                        "--archive",
                        str(self.tmp / "should-not-write"),
                    ]
                )
            self.assertIn("allow-live", str(ctx.exception).lower())
            self.assertFalse((self.tmp / "should-not-write").exists())
        finally:
            if saved_ci is not None:
                os.environ["CI"] = saved_ci
            if saved_gha is not None:
                os.environ["GITHUB_ACTIONS"] = saved_gha

    def test_archive_refuses_systemd_destination(self) -> None:
        with self.assertRaises(SystemExit) as ctx:
            mod.apply_release(
                self.web,
                self.worker,
                self.src_web,
                self.src_worker,
                Path("/etc/systemd/system/celeventic.service.d"),
            )
        self.assertIn("inside systemd", str(ctx.exception).lower())
        self.assertTrue((self.web / "zz-rc-post135.conf").is_file())

    def test_restore_writes_pre_restore_snapshot(self) -> None:
        snap = self.tmp / "snap"
        pre = self.tmp / "snap.pre-restore"
        archive = self.tmp / "archive"
        mod.snapshot_dirs(self.web, self.worker, snap)
        mod.apply_release(self.web, self.worker, self.src_web, self.src_worker, archive)
        self.assertEqual(mod.merge_dir(self.web)["WorkingDirectory"], STAGE)
        mod.restore_dirs(self.web, self.worker, snap, pre_restore=pre)
        self.assertTrue((pre / "MANIFEST.json").is_file())
        self.assertTrue((pre / "web" / "zzz-active-release.conf").is_file())
        self.assertEqual(mod.merge_dir(self.web)["WorkingDirectory"], PREV)
        self.assertTrue((self.web / "network.conf").is_file())

    def test_concurrent_apply_refused_while_locked(self) -> None:
        lock = mod.acquire_lock(mod.lock_path_for(self.web, self.worker))
        try:
            with self.assertRaises(SystemExit) as ctx:
                mod.main(
                    [
                        "apply",
                        "--web-dir",
                        str(self.web),
                        "--worker-dir",
                        str(self.worker),
                        "--web-src",
                        str(self.src_web),
                        "--worker-src",
                        str(self.src_worker),
                        "--archive",
                        str(self.tmp / "archive-locked"),
                    ]
                )
            self.assertIn("another drop-in operation", str(ctx.exception))
            self.assertFalse((self.tmp / "archive-locked").exists())
        finally:
            lock.close()

    def test_ci_refuses_allow_live(self) -> None:
        previous = os.environ.get("CI")
        os.environ["CI"] = "true"
        try:
            with self.assertRaises(SystemExit) as ctx:
                mod.main(
                    [
                        "--allow-live",
                        "apply",
                        "--web-dir",
                        "/etc/systemd/system/celeventic.service.d",
                        "--worker-dir",
                        "/etc/systemd/system/celeventic-worker.service.d",
                        "--web-src",
                        str(self.src_web),
                        "--worker-src",
                        str(self.src_worker),
                        "--archive",
                        str(self.tmp / "ci-should-not-write"),
                    ]
                )
            self.assertIn("CI must not mutate", str(ctx.exception))
            self.assertFalse((self.tmp / "ci-should-not-write").exists())
        finally:
            if previous is None:
                os.environ.pop("CI", None)
            else:
                os.environ["CI"] = previous


if __name__ == "__main__":
    unittest.main()
