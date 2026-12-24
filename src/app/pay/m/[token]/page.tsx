import { PayQrLanding } from "@/components/ecosystem/pay-qr-landing";

export const dynamic = "force-dynamic";

/** Merchant collection QR. Never debit the visitor. */
export default async function MerchantReceivePayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PayQrLanding kind="merchant_receive" token={token} />;
}
