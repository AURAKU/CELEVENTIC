import assert from "node:assert/strict";
import { describe, it } from "node:test";
import path from "node:path";
import { resolveDatabaseUrl } from "@/lib/db/resolve-database-url";

describe("resolveDatabaseUrl (SQLite Error 14 prevention)", () => {
  const cwd = "/Users/demo/Aura Group Innovative/Celeventic/CELEVENTIC-main";
  const schemaDir = path.join(cwd, "prisma");

  it("rewrites file:./prisma/dev.db away from schema-relative double path", () => {
    const r = resolveDatabaseUrl("file:./prisma/dev.db", { cwd, schemaDir });
    assert.equal(r.absolutePath, path.join(schemaDir, "dev.db"));
    assert.ok(r.url.startsWith("file:/"));
    assert.ok(r.notes.some((n) => /rewrote/i.test(n)));
  });

  it("resolves schema-relative file:./dev.db to absolute prisma/dev.db", () => {
    const r = resolveDatabaseUrl("file:./dev.db", { cwd, schemaDir });
    assert.equal(r.absolutePath, path.join(schemaDir, "dev.db"));
    assert.match(r.diagnostic, /sqlite:/);
  });

  it("keeps absolute paths with spaces (no percent-encoding)", () => {
    const abs = path.join(schemaDir, "dev.db");
    const r = resolveDatabaseUrl(`file:${abs}`, { cwd, schemaDir });
    assert.equal(r.absolutePath, abs);
    assert.ok(!r.url.includes("%20"));
  });

  it("decodes percent-encoded paths back to raw absolute form", () => {
    const abs = path.join(schemaDir, "dev.db");
    const encoded = `file:${encodeURI(abs)}`;
    const r = resolveDatabaseUrl(encoded, { cwd, schemaDir });
    assert.equal(r.absolutePath, abs);
    assert.ok(!r.url.includes("%20"));
  });

  it("does not print postgres connection details", () => {
    const r = resolveDatabaseUrl("postgresql://user:secret@host/db", { cwd, schemaDir });
    assert.equal(r.absolutePath, null);
    assert.equal(r.diagnostic, "non-file (postgres/other) — path not printed");
    assert.ok(!r.diagnostic.includes("secret"));
  });
});
