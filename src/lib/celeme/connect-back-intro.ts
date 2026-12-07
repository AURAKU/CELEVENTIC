export const CELEME_CONNECT_SENDER_ID = "celeme_connect_sender_v1";

export function celeMeConnectBackThreadId(connectionId: string): string {
  return `connect-back:${connectionId.trim()}`;
}

export function formatConnectBackCeleMeBody(input: {
  visitorName: string;
  visitorEmail?: string | null;
  visitorPhone?: string | null;
  visitorCompany?: string | null;
  visitorTitle?: string | null;
  note?: string | null;
  guestHasAccount?: boolean;
}): string {
  const name = input.visitorName.trim() || "A guest";
  const lines = [
    `Connect Back from ${name}`,
    "",
    input.guestHasAccount
      ? `${name} sent this intro from your CeleYou. You can continue the conversation in CeleMe.`
      : `${name} sent this intro from your CeleYou. They are not in CeleMe yet — follow up by email or phone.`,
    "",
    `Name: ${name}`,
  ];
  if (input.visitorEmail?.trim()) lines.push(`Email: ${input.visitorEmail.trim()}`);
  if (input.visitorPhone?.trim()) lines.push(`Phone: ${input.visitorPhone.trim()}`);
  if (input.visitorCompany?.trim()) lines.push(`Company: ${input.visitorCompany.trim()}`);
  if (input.visitorTitle?.trim()) lines.push(`Title: ${input.visitorTitle.trim()}`);
  if (input.note?.trim()) {
    lines.push("", input.note.trim());
  }
  return lines.join("\n");
}
