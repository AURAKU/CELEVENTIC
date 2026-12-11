import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { INVITE_SECTION_EVENT, openInviteSection } from "../invite-section";

const listeners = new Map<string, Set<(event: Event) => void>>();

describe("invite section", () => {
  const previous = globalThis.window;
  globalThis.window = {
    addEventListener(type: string, listener: (event: Event) => void) {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type: string, listener: (event: Event) => void) {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent(event: Event) {
      let prevented = false;
      const preventable = event as Event & { preventDefault: () => void };
      preventable.preventDefault = () => {
        prevented = true;
      };
      for (const listener of listeners.get(event.type) ?? []) listener(event);
      return !prevented;
    },
  } as unknown as Window & typeof globalThis;

  after(() => {
    globalThis.window = previous;
    listeners.clear();
  });

  it("lets a cinematic scene claim a section that is not in the document", () => {
    const heard: string[] = [];
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ sectionId: string }>).detail;
      heard.push(detail.sectionId);
      event.preventDefault();
    };
    globalThis.window.addEventListener(INVITE_SECTION_EVENT, listener);
    assert.equal(openInviteSection("rsvp"), true);
    assert.deepEqual(heard, ["rsvp"]);
    globalThis.window.removeEventListener(INVITE_SECTION_EVENT, listener);
  });

  it("reports a section missing when nothing claims it", () => {
    assert.equal(openInviteSection("missing-section"), false);
  });
});
