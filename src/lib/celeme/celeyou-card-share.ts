export const CELEYOU_CARD_SHARE_MARKER = "[CeleYou card]";

export function buildCeleYouCardShareBody(input: { displayName: string; url: string }): string {
  const name = input.displayName.trim().slice(0, 80) || "CeleYou";
  const url = input.url.trim();
  return `${CELEYOU_CARD_SHARE_MARKER} ${name}. ${url}. Sharing a CeleYou link is not a government identity credential and does not authorize a payment.`;
}

export function isCeleYouCardShareBody(body: string): boolean {
  return body.startsWith(CELEYOU_CARD_SHARE_MARKER);
}
