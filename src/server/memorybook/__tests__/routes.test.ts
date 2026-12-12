import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("src/app/api/funeral-memorybook");

function read(relative: string) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

describe("memory book routes", () => {
  it("uses the session helper and does not add export or qr routes", () => {
    const create = read("route.ts");
    const readBook = read("[publicId]/route.ts");
    const document = read("[publicId]/document/route.ts");
    const publish = read("[publicId]/publish/route.ts");
    const access = read("[publicId]/access/route.ts");
    assert.match(create, /getSession/);
    assert.match(create, /verifyEventAccess/);
    assert.match(create, /memoryBookService\.create/);
    assert.match(readBook, /getSession/);
    assert.match(readBook, /getForViewer/);
    assert.match(document, /getSession/);
    assert.match(document, /saveDocument/);
    assert.match(publish, /getSession/);
    assert.match(publish, /memoryBookService\.publish/);
    assert.match(access, /checkAccess/);
    assert.equal(fs.existsSync(path.join(root, "[publicId]/export/route.ts")), false);
    assert.equal(fs.existsSync(path.join(root, "[publicId]/qr/route.ts")), false);
  });
});
