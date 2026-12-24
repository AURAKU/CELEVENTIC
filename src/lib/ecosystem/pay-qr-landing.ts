import {
  isEcosystemQrToken,
  type EcosystemQrNamespace,
} from "@/lib/ecosystem/qr-namespaces";
import type { CelePayCopyKey } from "@/lib/fintech/celepay-wallet";

export type PayQrLandingKind = "personal_receive" | "merchant_receive" | "fixed_request" | "invoice";

const LANDING: Record<
  PayQrLandingKind,
  {
    namespace: PayQrLandingKind;
    celeUriPrefix: string;
    titleKey: CelePayCopyKey;
  }
> = {
  personal_receive: {
    namespace: "personal_receive",
    celeUriPrefix: "cele://v1/pay-receive/",
    titleKey: "receiveQrTitle",
  },
  merchant_receive: {
    namespace: "merchant_receive",
    celeUriPrefix: "cele://v1/merchant/",
    titleKey: "merchantQrTitle",
  },
  fixed_request: {
    namespace: "fixed_request",
    celeUriPrefix: "cele://v1/pay-fixed/",
    titleKey: "requestQrTitle",
  },
  invoice: {
    namespace: "invoice",
    celeUriPrefix: "cele://v1/pay-invoice/",
    titleKey: "invoiceQrTitle",
  },
};

export function payQrLandingSpec(kind: PayQrLandingKind) {
  return LANDING[kind];
}

/** HTTPS landing for a scanned receive/request code. Never a debit. */
export function payQrHttpsPath(kind: PayQrLandingKind, token: string): string | null {
  if (!isEcosystemQrToken(token)) return null;
  const encoded = encodeURIComponent(token);
  switch (kind) {
    case "personal_receive":
      return `/pay/r/${encoded}`;
    case "merchant_receive":
      return `/pay/m/${encoded}`;
    case "fixed_request":
      return `/pay/f/${encoded}`;
    case "invoice":
      return `/pay/i/${encoded}`;
    default:
      return null;
  }
}

export function payQrContinueHref(kind: PayQrLandingKind, token: string): string | null {
  if (!isEcosystemQrToken(token)) return null;
  const spec = LANDING[kind];
  const qr = `${spec.celeUriPrefix}${token}`;
  return `/dashboard/celepay?action=send&qr=${encodeURIComponent(qr)}`;
}

export function isPayQrLandingNamespace(namespace: EcosystemQrNamespace): namespace is PayQrLandingKind {
  return namespace in LANDING;
}
