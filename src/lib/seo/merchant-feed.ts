/**
 * Google Merchant Center feed builder — preparation only.
 * Emits RSS/XML from real catalog rows when database is available.
 * Live submission requires GOOGLE_MERCHANT_CENTER_* env (see growth-integrations).
 */

export type MerchantFeedItem = {
  id: string;
  title: string;
  description: string;
  link: string;
  imageLink?: string;
  availability: "in_stock" | "out_of_stock" | "preorder";
  price: string;
  brand?: string;
};

export function merchantFeedItemToXml(item: MerchantFeedItem): string {
  const escape = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  return `<item>
  <g:id>${escape(item.id)}</g:id>
  <g:title>${escape(item.title)}</g:title>
  <g:description>${escape(item.description)}</g:description>
  <g:link>${escape(item.link)}</g:link>
  ${item.imageLink ? `<g:image_link>${escape(item.imageLink)}</g:image_link>` : ""}
  <g:availability>${item.availability}</g:availability>
  <g:price>${escape(item.price)}</g:price>
  ${item.brand ? `<g:brand>${escape(item.brand)}</g:brand>` : ""}
</item>`;
}

export function merchantFeedEnvelope(itemsXml: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Celeventic CeleMarket / CeleYou</title>
    <description>Prepared product feed — not live until Merchant Center credentials are configured.</description>
    ${itemsXml}
  </channel>
</rss>`;
}