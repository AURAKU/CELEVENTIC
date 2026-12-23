import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  addPreviewWish,
  deletePreviewWish,
  listPreviewWishes,
  previewWishWallKey,
  updatePreviewWish,
} from "@/lib/invitation/preview-wish-wall";

test("preview wish walls are keyed only by preview invitation ids", () => {
  assert.equal(previewWishWallKey("preview-femmora-flagship", null), "preview-femmora-flagship");
  assert.equal(previewWishWallKey(null, "preview-maison-vale"), "preview-maison-vale");
  assert.equal(
    previewWishWallKey("preview-aurelia-editorial-wedding", "preview-aurelia-editorial-wedding"),
    "preview-aurelia-editorial-wedding"
  );
  assert.equal(previewWishWallKey("live-guest-link-abc", "clxyz123"), null);
});

test("preview notes are shared on the same wall and stripped of markup", () => {
  const key = `preview-wish-wall-${Date.now()}`;
  const first = addPreviewWish(key, {
    authorName: "Alex Mensah",
    message: "The house looks <b>beautiful</b>",
  });
  const second = addPreviewWish(key, {
    authorName: "Ama",
    message: "Cannot wait",
  });
  const listed = listPreviewWishes(key);
  assert.equal(listed[0]?.id, second.id);
  assert.equal(listed[1]?.id, first.id);
  assert.equal(listed[1]?.message, "The house looks beautiful");
  assert.equal(listed.length, 2);
});

test("wishes POST no longer requires a client eventId when the invite link is present", () => {
  const route = readFileSync("src/app/api/invite/wishes/route.ts", "utf8");
  assert.match(route, /eventId: z\.preprocess\(blankToUndefined, z\.string\(\)\.min\(1\)\.optional\(\)\)/);
  assert.match(route, /previewWishWallKey/);
  assert.match(route, /addPreviewWish/);
  assert.match(route, /Invitation link required/);
  assert.match(route, /roleCanModerateWishes/);
  assert.match(route, /Invite link or invitationId required/);
});

test("wishes POST refuses a guest eventId without invitation proof", () => {
  const route = readFileSync("src/app/api/invite/wishes/route.ts", "utf8");
  assert.match(route, /Guests must prove invitation access via link \/ invitationId/);
  assert.match(route, /if \(!resolved\.invitationId && !canModerate\)/);
});

test("preview wish edit and delete are staff-only helpers", () => {
  const key = `preview-wish-mod-${Date.now()}`;
  const created = addPreviewWish(key, {
    authorName: "Alex Mensah",
    message: "this union is blesss",
  });
  const updated = updatePreviewWish(created.id, { message: "this union is blessed" });
  assert.equal(updated?.message, "this union is blessed");
  assert.equal(updated?.authorName, "Alex Mensah");
  assert.equal(deletePreviewWish(created.id), true);
  assert.equal(listPreviewWishes(key).length, 0);
  assert.equal(deletePreviewWish("preview-wish-missing"), false);
});

test("wish id route requires an organizer or admin before mutating preview wishes", () => {
  const route = readFileSync("src/app/api/invite/wishes/[id]/route.ts", "utf8");
  assert.match(route, /isPreviewWishId/);
  assert.match(route, /roleCanModerateWishes/);
  assert.match(route, /only the event organizer or a platform admin/i);
});
