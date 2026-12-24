import { PayQrLanding } from "@/components/ecosystem/pay-qr-landing";

export const dynamic = "force-dynamic";

/** Fixed-amount request QR. Never debit the visitor. */
export default async function FixedRequestPayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PayQrLanding kind="fixed_request" token={token} />;
}
