import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { liveInvitationWhere } from "@/lib/invitation/live-invitation";
import { guestFacingInviteLink } from "@/lib/invitation/public-invite-alias";
import { eventQrLinkService } from "@/services/qr-hub/event-qr-link.service";

type Ctx = { params: Promise<{ publicToken: string }> };

export const dynamic = "force-dynamic";

export default async function EventCompanionLandingPage({ params }: Ctx) {
  const { publicToken } = await params;
  const link = await eventQrLinkService.getByToken(publicToken);
  if (!link || link.type !== "COMPANION_LANDING" || link.status !== "ACTIVE") notFound();
  if (link.event.status === "CANCELLED") notFound();

  const invitation = await prisma.invitation.findFirst({
    where: liveInvitationWhere(link.eventId),
    orderBy: { updatedAt: "desc" },
    select: { uniqueLink: true, postAdmissionEnabled: true },
  });
  const inviteHref = invitation
    ? `/invite/${encodeURIComponent(guestFacingInviteLink(invitation.uniqueLink))}`
    : null;

  return (
    <main className="mx-auto min-h-dvh max-w-lg px-5 py-12" data-testid="event-companion-landing">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">
        {link.heading || "Event Companion"}
      </p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-slate-900">{link.event.title}</h1>
      <p className="mt-2 text-sm text-slate-600">
        {link.subtitle || "Verify with your pass to unlock personalised experiences."}
      </p>
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-700">
        <p>
          This public QR opens the celebration companion. Seating, gifts, and personal details stay
          hidden until the gate admits your party.
        </p>
        {inviteHref ? (
          <p className="mt-4">
            <Link href={inviteHref} className="font-semibold text-teal-700 underline-offset-4 hover:underline">
              Open your invitation
            </Link>
          </p>
        ) : (
          <p className="mt-4 text-slate-500">
            The hosts have not published an invitation for this companion yet.
          </p>
        )}
        {invitation && !invitation.postAdmissionEnabled ? (
          <p className="mt-3 text-slate-500">
            Event Companion is not enabled for guests on this invitation yet.
          </p>
        ) : null}
      </div>
      <p className="mt-8 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
        {link.footerText || "Admission required for personal details"}
      </p>
    </main>
  );
}
