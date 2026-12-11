import { prisma } from "@/lib/prisma";
import {
  CELEME_CONNECT_SENDER_ID,
  celeMeConnectBackThreadId,
  formatConnectBackCeleMeBody,
} from "@/lib/celeme/connect-back-intro";
import { messageService } from "@/services/messages/message.service";

async function ensureCeleMeConnectSender(): Promise<string> {
  const existing = await prisma.user.findUnique({
    where: { id: CELEME_CONNECT_SENDER_ID },
    select: { id: true },
  });
  if (existing) return existing.id;
  try {
    const created = await prisma.user.create({
      data: {
        id: CELEME_CONNECT_SENDER_ID,
        name: "CeleMe",
        status: "ACTIVE",
        role: "ORGANIZER",
      },
      select: { id: true },
    });
    return created.id;
  } catch {
    const again = await prisma.user.findUnique({
      where: { id: CELEME_CONNECT_SENDER_ID },
      select: { id: true },
    });
    if (!again) throw new Error("Could not resolve CeleMe Connect sender");
    return again.id;
  }
}

export async function deliverConnectBackToCeleMe(input: {
  connectionId: string;
  ownerUserId: string;
  visitorName: string;
  visitorEmail?: string | null;
  visitorPhone?: string | null;
  visitorCompany?: string | null;
  visitorTitle?: string | null;
  note?: string | null;
  visitorUserId?: string | null;
}): Promise<{ delivered: boolean; threadId: string }> {
  const threadId = celeMeConnectBackThreadId(input.connectionId);
  const already = await prisma.userMessage.findFirst({
    where: { threadId },
    select: { id: true },
  });
  if (already) return { delivered: true, threadId };

  const guestHasAccount = Boolean(
    input.visitorUserId && input.visitorUserId !== input.ownerUserId
  );
  const senderId = guestHasAccount
    ? input.visitorUserId!
    : await ensureCeleMeConnectSender();

  await messageService.send({
    senderId,
    recipientId: input.ownerUserId,
    threadId,
    subject: `Connect Back · ${input.visitorName.trim() || "Guest"}`,
    body: formatConnectBackCeleMeBody({
      visitorName: input.visitorName,
      visitorEmail: input.visitorEmail,
      visitorPhone: input.visitorPhone,
      visitorCompany: input.visitorCompany,
      visitorTitle: input.visitorTitle,
      note: input.note,
      guestHasAccount,
    }),
    bypassMessagingPolicy: true,
  });

  return { delivered: true, threadId };
}
