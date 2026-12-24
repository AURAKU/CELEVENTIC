import { PayQrLanding } from "@/components/ecosystem/pay-qr-landing";

export const dynamic = "force-dynamic";

/** Invoice QR. Never debit the visitor. */
export default async function InvoicePayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PayQrLanding kind="invoice" token={token} />;
}
