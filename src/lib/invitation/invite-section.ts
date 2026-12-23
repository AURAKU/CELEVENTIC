/**
 * Open a guest-invitation section.
 * A mounted element scrolls into view. A cinematic scene that is not mounted
 * can claim the request and show that scene instead of reporting it missing.
 */
export const INVITE_SECTION_EVENT = "celeventic:invite-section";

function scrollNested(el: HTMLElement) {
  let node: HTMLElement | null = el.parentElement;
  while (node) {
    const style = getComputedStyle(node);
    const canScroll = /(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 4;
    if (canScroll) {
      const elRect = el.getBoundingClientRect();
      const nodeRect = node.getBoundingClientRect();
      node.scrollTop += elRect.top - nodeRect.top - (node.clientHeight - elRect.height) / 2;
    }
    node = node.parentElement;
  }
}

export function openInviteSection(sectionId: string): boolean {
  const doc = globalThis.document;
  if (doc) {
    const el = doc.getElementById(sectionId);
    if (el) {
      scrollNested(el);
      const choice = el.querySelector<HTMLElement>("[data-testid='rsvp-choice-ACCEPTED']");
      if (choice) scrollNested(choice);
      return true;
    }
  }
  const target = globalThis.window;
  if (!target) return false;
  const event = new CustomEvent(INVITE_SECTION_EVENT, {
    cancelable: true,
    detail: { sectionId },
  });
  return !target.dispatchEvent(event);
}
