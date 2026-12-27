import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { realpathSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { resolveUploadPath } from "../file-storage";

describe("resolveUploadPath", () => {
  let tmpRoot: string;
  let prev: string | undefined;

  before(async () => {
    tmpRoot = await mkdtemp(path.join(os.tmpdir(), "celeventic-upload-root-"));
    prev = process.env.UPLOAD_DIR;
    process.env.UPLOAD_DIR = tmpRoot;
    await mkdir(path.join(tmpRoot, "invitations", "u1"), { recursive: true });
    await writeFile(path.join(tmpRoot, "invitations", "u1", "photo.jpg"), Buffer.from([0xff, 0xd8]));
  });

  after(async () => {
    if (prev === undefined) delete process.env.UPLOAD_DIR;
    else process.env.UPLOAD_DIR = prev;
    await rm(tmpRoot, { recursive: true, force: true });
  });

  it("resolves a nested original under UPLOAD_DIR", () => {
    assert.equal(
      resolveUploadPath("invitations/u1/photo.jpg"),
      path.join(realpathSync(tmpRoot), "invitations", "u1", "photo.jpg")
    );
  });

  it("rejects parent-directory traversal", () => {
    assert.throws(() => resolveUploadPath("../.env"));
    assert.throws(() => resolveUploadPath("invitations/../../.env"));
    assert.throws(() => resolveUploadPath("invitations/u1/../../../.env"));
  });

  it("rejects empty, root, and null-byte paths", () => {
    assert.throws(() => resolveUploadPath(""));
    assert.throws(() => resolveUploadPath("/"));
    assert.throws(() => resolveUploadPath("uploads/"));
    assert.throws(() => resolveUploadPath("invitations/\0secret"));
  });

  it("does not treat a sibling prefix as inside the upload root", () => {
    const escaped = `${path.basename(tmpRoot)}-evil/secret.webp`;
    assert.throws(() => resolveUploadPath(`../${escaped}`));
  });

  it("rejects a file symlink that escapes UPLOAD_DIR", async () => {
    const outside = path.join(os.tmpdir(), `celeventic-upload-outside-${Date.now()}`);
    await writeFile(outside, "secret");
    try {
      await symlink(outside, path.join(tmpRoot, "escape.dat"));
      assert.throws(() => resolveUploadPath("escape.dat"));
    } finally {
      await rm(outside, { force: true });
    }
  });

  it("rejects a directory symlink that escapes UPLOAD_DIR", async () => {
    const outsideDir = await mkdtemp(path.join(os.tmpdir(), "celeventic-upload-out-dir-"));
    await writeFile(path.join(outsideDir, "secret.env"), "NEXTAUTH_SECRET=no");
    try {
      await symlink(outsideDir, path.join(tmpRoot, "outlink"));
      assert.throws(() => resolveUploadPath("outlink/secret.env"));
    } finally {
      await rm(outsideDir, { recursive: true, force: true });
    }
  });
});
