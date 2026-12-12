import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ISSUED_CREDENTIAL_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("issued credential list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(ISSUED_CREDENTIAL_LIMIT, 8);
    const emptyWindow = listWindow(4, ISSUED_CREDENTIAL_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, ISSUED_CREDENTIAL_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, ISSUED_CREDENTIAL_LIMIT, 9);
    const past = paginatedResult([{ serial: "kept" }], 9, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 9);
    assert.equal(past.limit, ISSUED_CREDENTIAL_LIMIT);
    assert.equal(pastWindow.skip, ISSUED_CREDENTIAL_LIMIT);
    assert.deepEqual(past.items, [{ serial: "kept" }]);
  });

  it("counts issued credentials before choosing the page", () => {
    const source = readFileSync(new URL("../ticket-issuance.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("export async function listIssuedCredentialPage"),
      source.indexOf("export async function credentialOrderForQr")
    );
    const countAt = list.indexOf("prisma.qrCode.count");
    const windowAt = list.indexOf("listWindow(page, ISSUED_CREDENTIAL_LIMIT, total)");
    const queryAt = list.indexOf("prisma.qrCode.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /orderBy: \[{ createdAt: "asc" }, \{ id: "asc" }\]/);
    assert.match(list, /isRevoked: false/);
    assert.match(list, /select: \{ id: true \}/);
    assert.match(list, /paginatedResult\(/);
    const query = list.slice(queryAt, list.indexOf("const serialById"));
    assert.equal(query.includes("token"), false);
    assert.equal(query.includes("retrievalKey"), false);
    assert.equal(query.includes("email"), false);
    const mapped = list.slice(list.indexOf("rendered.map"), list.indexOf("total,"));
    assert.match(mapped, /serial: credential\.serial/);
    assert.equal(mapped.includes("token"), false);
    assert.equal(mapped.includes("qrCodeId"), false);
    assert.equal(mapped.includes("retrievalKey"), false);
    assert.equal(mapped.includes("email"), false);

    const fullLoad = source.slice(
      source.indexOf("export async function loadOrderCredentials"),
      source.indexOf("export async function listIssuedCredentialPage")
    );
    assert.equal(fullLoad.includes("listWindow"), false);
    assert.equal(fullLoad.includes("ISSUED_CREDENTIAL_LIMIT"), false);

    const mint = source.slice(source.indexOf("export async function issueOrderCredentials"));
    assert.equal(mint.includes("listIssuedCredentialPage"), false);
    assert.equal(mint.includes("listWindow"), false);

    const revoke = source.slice(
      source.indexOf("export async function assertUnusedIssuedCredentials"),
      source.indexOf("export async function replaceOrderCredentials")
    );
    assert.match(revoke, /This ticket has already been admitted/);
    assert.equal(revoke.includes("listWindow"), false);
    assert.equal(revoke.includes("listIssuedCredentialPage"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(new URL("../../../app/tickets/guest/page.tsx", import.meta.url), "utf8");
    const route = readFileSync(
      new URL("../../../app/api/tickets/orders/[orderId]/credentials/route.ts", import.meta.url),
      "utf8"
    );
    const checkout = readFileSync(new URL("../ticket.service.ts", import.meta.url), "utf8");
    const get = route.slice(route.indexOf("export async function GET"));
    const payload = get.slice(get.lastIndexOf("return NextResponse.json"));
    assert.match(client, /No tickets issued for this order yet\./);
    assert.match(client, /No tickets on this page\./);
    assert.match(client, /page: String\(nextPage\)/);
    assert.match(client, /setPage\(returnedPage\)/);
    assert.match(client, /onPageChange=/);
    assert.match(client, /ISSUED_CREDENTIAL_LIMIT/);
    assert.match(client, /PaginationBar/);
    assert.match(client, /fetch\(\s*`\/api\/tickets\/orders\/\$\{encodeURIComponent\(orderValue\.trim\(\)\)\}\/credentials\?\$\{params\}`/);
    const shown = client.slice(client.indexOf("No tickets issued for this order yet."), client.indexOf("<PaginationBar"));
    assert.equal(shown.includes("retrievalKey"), false);
    assert.equal(shown.includes("email"), false);
    assert.match(get, /parsePaginationFromUrl/);
    assert.match(get, /listIssuedCredentialPage\(order\.eventId, order\.id, page\)/);
    assert.equal(get.includes("loadOrderCredentials"), false);
    assert.match(payload, /page: listed\.page/);
    assert.match(payload, /pages: listed\.pages/);
    assert.match(payload, /total: listed\.total/);
    assert.match(payload, /limit: listed\.limit/);
    assert.match(payload, /items: listed\.items/);
    assert.equal(payload.includes("token"), false);
    assert.equal(payload.includes("retrievalKey"), false);
    assert.equal(payload.includes("email"), false);
    assert.equal(payload.includes("buyerEmail"), false);

    const purchase = checkout.slice(
      checkout.indexOf("private async purchaseTicketOnce"),
      checkout.indexOf("async confirmPurchase")
    );
    const confirm = checkout.slice(
      checkout.indexOf("async confirmPurchase"),
      checkout.indexOf("async cancelOrder")
    );
    assert.equal(purchase.includes("listIssuedCredentialPage"), false);
    assert.equal(purchase.includes("ISSUED_CREDENTIAL_LIMIT"), false);
    assert.equal(confirm.includes("listIssuedCredentialPage"), false);
    assert.equal(confirm.includes("ISSUED_CREDENTIAL_LIMIT"), false);
    assert.match(confirm, /loadOrderCredentials/);
  });
});
