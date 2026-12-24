import { PayQrLanding } from "@/components/ecosystem/pay-qr-landing";

export const dynamic = "force-dynamic";

/**
 * Personal receive QR. Resolves who should be paid. It never debit the visitor.
 */
export default async function PersonalReceivePayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PayQrLanding kind="personal_receive" token={token} />;
}
