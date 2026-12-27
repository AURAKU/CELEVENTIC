/**
 * Customer-facing CeleWallet copy.
 * Accurate about failure and practice-money limits. Never names databases,
 * providers, internal codes, or request machinery.
 */

const TECHNICAL =
  /postgres|database_url|database|prisma|redis|hostinger|idempotenc|journal|ledger|payload|bigint|sqlite|celewallet_|econn|environment mismatch|bucket|delta |account_type|stack|sandbox funding|zod|expected |received |denied access/i;

const SAFE_EXACT: Record<string, string> = {
  "Payment PIN must be 4 to 6 numeric digits.": "Your PIN needs to be 4 to 6 numbers.",
  "Choose a stronger Payment PIN (avoid sequential or repeated digits).":
    "Choose a PIN that isn’t easy to guess. Avoid sequences or repeated numbers.",
  "You cannot transfer funds to yourself.": "You can’t send money to yourself.",
  "Sender and recipient must differ.": "You can’t send money to yourself.",
  "Create a Payment PIN in Financial Security Settings before authorizing transfers.":
    "Create a payment PIN before you send money.",
  "Provide a valid CeleYou handle, CeleID, phone, or QR.":
    "Enter a username, phone number, or receive code.",
  "Unrecognized or invalid payment QR payload.": "We couldn’t read that receive code.",
  "Payment PIN is already configured. Use PIN change or verified recovery instead.":
    "You already have a payment PIN. Update it instead of creating a new one.",
  "Recipient account is unavailable.": "We couldn’t find that recipient.",
  "Unauthorized": "Please sign in again to continue.",
};

export const CUSTOMER_SIGN_IN_AGAIN = "Please sign in again to continue.";
export const CUSTOMER_WAIT_A_MOMENT =
  "You’ve made several requests. Please wait a moment and try again.";
export const CUSTOMER_TRY_LATER = "This service is temporarily unavailable. Please try again later.";
export const CUSTOMER_CHECK_DETAILS = "Please check the information you’ve entered.";
export const CUSTOMER_WALLET_UNAVAILABLE =
  "Your wallet is temporarily unavailable. Please try again later.";
export const CUSTOMER_COULD_NOT_COMPLETE = "We couldn’t complete that. Please try again.";

export function customerWalletMessage(code: string | undefined, raw: string | undefined): string {
  const message = raw?.trim() ?? "";

  if (message.startsWith("Incorrect Payment PIN")) {
    const remaining = message.match(/(\d+)\s+attempt/)?.[1];
    return remaining
      ? `That PIN doesn’t match. ${remaining} ${remaining === "1" ? "try" : "tries"} remaining.`
      : "That PIN doesn’t match. Please try again.";
  }
  if (message.startsWith("Too many failed PIN attempts") || message.startsWith("Payment PIN is temporarily locked")) {
    return "Your PIN is temporarily locked after several incorrect attempts. Please try again later.";
  }
  if (SAFE_EXACT[message]) return SAFE_EXACT[message];

  switch (code) {
    case "DATABASE_UNAVAILABLE":
      return CUSTOMER_WALLET_UNAVAILABLE;
    case "PIN_LOCKED":
      return "Your PIN is temporarily locked. Please try again later.";
    case "PIN_INVALID":
      return "That PIN doesn’t match. Please try again.";
    case "PIN_NOT_SET":
      return "Create a payment PIN before you send money.";
    case "AUTH_TOKEN_EXPIRED":
    case "AUTH_TOKEN_INVALID":
      return "Please enter your PIN again to continue.";
    case "AUTH_TOKEN_REPLAYED":
      return "This confirmation was already used. Enter your PIN again.";
    case "IDEMPOTENCY_PAYLOAD_MISMATCH":
      return "This request has already been processed.";
    case "INSUFFICIENT_FUNDS":
      return "You don’t have enough in your wallet for this payment.";
    case "ACCOUNT_RESTRICTED":
      return "This wallet can’t be used for that payment right now.";
    case "RISK_BLOCKED":
      return "This payment couldn’t be completed. Please try again later or contact support.";
    case "NOT_FOUND":
      return "We couldn’t find that payment.";
    case "FORBIDDEN":
      return "You don’t have permission to view this.";
    case "VALIDATION_ERROR":
      if (message && !TECHNICAL.test(message) && message.length < 180) return message;
      return CUSTOMER_CHECK_DETAILS;
    default:
      break;
  }

  if (message && !TECHNICAL.test(message) && message.length < 180 && !message.includes("_")) {
    return message;
  }
  return CUSTOMER_COULD_NOT_COMPLETE;
}

/** Zod and parser failures must not reach the customer as schema text. */
export function customerRequestProblem(raw?: string | null): string {
  const message = raw?.trim() ?? "";
  if (!message || TECHNICAL.test(message) || /invalid transfer|invalid pin|invalid top-up|invalid json/i.test(message)) {
    return CUSTOMER_CHECK_DETAILS;
  }
  return customerWalletMessage(undefined, message);
}
