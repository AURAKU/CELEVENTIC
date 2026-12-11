import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

function handler(source: string, name: string): string {
  const marker = `export async function ${name}`;
  const start = source.indexOf(marker);
  assert.ok(start >= 0, name);
  return source.slice(start);
}

describe("CelePay intent routes", () => {
  it("requires the signed-in session and does not call the ledger or the transfer preview", () => {
    const src = readFileSync(new URL("../route.ts", import.meta.url), "utf8");
    const cancel = readFileSync(new URL("../[id]/cancel/route.ts", import.meta.url), "utf8");
    const post = handler(src, "POST");
    const get = handler(src, "GET");
    const cancelPost = handler(cancel, "POST");

    assert.ok(post.indexOf("getSession") >= 0, "getSession");
    assert.ok(post.indexOf("getSession") < post.indexOf("intentActorId"), "owner comes from the session");
    assert.ok(post.indexOf("if (!ownerUserId)") < post.indexOf("createCelePayIntent"), "a draft is created only after auth");
    assert.ok(get.indexOf("getSession") < get.indexOf("listCelePayIntents"), "listing is authenticated");
    assert.equal(src.includes("raw.ownerUserId"), false);
    assert.equal(src.includes("body.ownerUserId"), false);
    assert.equal(post.includes("executeInternalWalletTransfer"), false);
    assert.equal(post.includes("runDocumentedSandboxInternalTransferPreview"), false);
    assert.equal(post.includes("transfer/preview"), false);
    assert.equal(post.includes("postJournalEntry"), false);
    assert.match(post, /refused\(401, "Unauthorized"\)/);
    assert.match(src, /journalWritten: false/);
    assert.match(src, /moneyMoved: false/);

    assert.ok(cancelPost.indexOf("getSession") < cancelPost.indexOf("intentActorId"), "cancel owner comes from the session");
    assert.ok(cancelPost.indexOf("if (!ownerUserId)") < cancelPost.indexOf("cancelCelePayIntent"), "cancel runs only after auth");
    assert.match(cancel, /export async function POST/);
    assert.equal(cancelPost.includes("executeInternalWalletTransfer"), false);
    assert.equal(cancelPost.includes("runDocumentedSandboxInternalTransferPreview"), false);
    assert.equal(cancelPost.includes("transfer/preview"), false);
    assert.equal(cancelPost.includes("postJournalEntry"), false);
    assert.match(cancel, /journalWritten: false/);
    assert.match(cancel, /moneyMoved: false/);
  });
});
