import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { resolve } from "node:path";

const frameSrc = readFileSync(
  resolve("src/components/events/public-event-hero-frame.tsx"),
  "utf8"
);
const pageSrc = readFileSync(resolve("src/app/e/[slug]/page.tsx"), "utf8");

describe("public event hero frame", () => {
  it("keeps the selected cinematic window and gradient overlay", () => {
    assert.match(frameSrc, /h-64 overflow-hidden bg-slate-900 sm:h-80 lg:h-\[28rem\]/);
    assert.match(
      frameSrc,
      /absolute inset-0 bg-gradient-to-t from-slate-900\/70 via-slate-900\/20 to-transparent/
    );
  });

  it("shows the full photograph over a blurred copy of the same image", () => {
    assert.match(frameSrc, /object-contain object-center/);
    assert.match(frameSrc, /scale-110 object-cover object-center blur-2xl/);
    assert.doesNotMatch(
      frameSrc,
      /<Image[^>]*alt=\{alt\}[^>]*className="object-cover"/
    );
  });

  it("is the hero used by the public event mini-site", () => {
    assert.match(pageSrc, /PublicEventHeroFrame/);
    assert.match(pageSrc, /<PublicEventHeroFrame src=\{site\.coverImageUrl\} alt=\{site\.title\} \/>/);
    assert.doesNotMatch(pageSrc, /className="object-cover" priority/);
  });

  it("keeps the overlay on tablet/desktop and clears compact portraits", () => {
    assert.match(pageSrc, /absolute bottom-0 inset-x-0 hidden p-6 text-white sm:block sm:p-10/);
    assert.match(pageSrc, /px-4 py-5 sm:hidden/);
  });
});
