import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gallerySlideWindow } from "../gallery-slide-window";

describe("gallery slide window", () => {
  it("mounts only the current slide and its neighbours", () => {
    assert.deepEqual(gallerySlideWindow(0, 0), []);
    assert.deepEqual(gallerySlideWindow(1, 4), [0]);
    assert.deepEqual(gallerySlideWindow(2, 0), [0, 1]);
    assert.deepEqual(gallerySlideWindow(10, 0), [0, 1, 9]);
    assert.deepEqual(gallerySlideWindow(10, 4), [3, 4, 5]);
    assert.deepEqual(gallerySlideWindow(10, 9), [0, 8, 9]);
    assert.deepEqual(gallerySlideWindow(10, 24), [3, 4, 5]);
  });
});
