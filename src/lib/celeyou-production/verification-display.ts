/**
 * Single source of truth for how a physical card's verification state is presented.
 *
 * Stored values (PhysicalCard.verificationStatus): UNVERIFIED | AUTO_VERIFIED | OPERATOR_ATTESTED | VERIFICATION_FAILED.
 * "UNVERIFIED" means no verification has been recorded yet and is presented as VERIFICATION_PENDING so it can never be
 * mistaken for a verified or failed card.
 */
export type VerificationTone = "success" | "attested" | "pending" | "failed";

export type VerificationDisplay = {
  label: "AUTO_VERIFIED" | "OPERATOR_ATTESTED" | "VERIFICATION_PENDING" | "VERIFICATION_FAILED";
  tone: VerificationTone;
  /** Honest one-line meaning, safe to show to operators. */
  meaning: string;
  /** Tailwind classes for a bordered badge. */
  badgeClass: string;
};

export function describeVerification(status: string | null | undefined): VerificationDisplay {
  switch (status) {
    case "AUTO_VERIFIED":
      return {
        label: "AUTO_VERIFIED",
        tone: "success",
        meaning: "Reader wrote the card and independently read it back; the URL matched.",
        badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    case "OPERATOR_ATTESTED":
      return {
        label: "OPERATOR_ATTESTED",
        tone: "attested",
        meaning: "A person attests they tapped the physical card. Not machine-verified.",
        badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
      };
    case "VERIFICATION_FAILED":
    case "FAILED":
      return {
        label: "VERIFICATION_FAILED",
        tone: "failed",
        meaning: "Verification was attempted and did not match. Do not ship; re-encode or quarantine.",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-300",
      };
    default:
      return {
        label: "VERIFICATION_PENDING",
        tone: "pending",
        meaning: "No verification recorded yet.",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}
