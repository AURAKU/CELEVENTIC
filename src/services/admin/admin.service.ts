import { hashPassword } from "@/lib/auth/password";
import { phoneIdentityTaken } from "@/lib/auth/auth-identifier-lookup";
import { canonicalizeSignupPhone, normalizeAuthEmail } from "@/lib/auth/phone-identity";
import { prisma } from "@/lib/prisma";
import { generateToken } from "@/lib/utils";
import { eventService } from "@/services/events/event.service";
import { mergeShowcaseEvents, showcaseTitleList } from "@/lib/events/showcase-events";
import type { EventStatus, Prisma, UserRole, UserStatus } from "@prisma/client";

export class AdminService {
  async getStats() {
    const [users, events, invitations, tickets, revenue, messages, qrScans] = await Promise.all([
      prisma.user.count(),
      prisma.event.count(),
      prisma.invitation.count(),
      prisma.ticket.aggregate({ _sum: { soldCount: true } }),
      prisma.payment.aggregate({
        where: { status: "SUCCESSFUL" },
        _sum: { amount: true },
      }),
      prisma.campaignMessage.count({ where: { status: "SENT" } }),
      prisma.qrScan.count({ where: { result: "VALID" } }),
    ]);

    return {
      totalUsers: users,
      totalEvents: events,
      totalInvitations: invitations,
      totalTicketsSold: tickets._sum.soldCount ?? 0,
      totalRevenue: Number(revenue._sum.amount ?? 0),
      totalMessagesSent: messages,
      totalQrScans: qrScans,
    };
  }

  async getUsers(page = 1, limit = 20, search?: string) {
    const where = search
      ? {
          OR: [
            { name: { contains: search } },
            { email: { contains: search } },
            { phone: { contains: search } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          isVerified: true,
          createdAt: true,
          lastLoginAt: true,
          _count: { select: { events: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return { users, total, page, limit };
  }

  async createUser(data: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    phone?: string;
  }) {
    const passwordHash = await hashPassword(data.password);
    const email = normalizeAuthEmail(data.email);
    const phone = data.phone?.trim() ? canonicalizeSignupPhone(data.phone) : data.phone;
    if (phone) {
      const taken = await phoneIdentityTaken(phone);
      if (taken !== "available") throw new Error("Phone already registered");
    }
    const existingEmail = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existingEmail) throw new Error("Email already registered");
    return prisma.user.create({
      data: {
        name: data.name,
        email,
        phone,
        passwordHash,
        role: data.role,
        status: "ACTIVE",
        isVerified: true,
      },
      select: { id: true, name: true, email: true, role: true, status: true },
    });
  }

  async resetUserPassword(userId: string, password: string) {
    const passwordHash = await hashPassword(password);
    return prisma.user.update({
      where: { id: userId },
      data: { passwordHash, sessionInvalidatedAt: new Date() },
      select: { id: true, email: true },
    });
  }

  async updateUser(
    userId: string,
    data: Partial<{ name: string; email: string; phone: string; role: UserRole; status: UserStatus }>
  ) {
    if (data.role && data.role !== "SUPER_ADMIN") {
      const target = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
      if (target?.role === "SUPER_ADMIN") {
        const superAdmins = await prisma.user.count({ where: { role: "SUPER_ADMIN" } });
        if (superAdmins <= 1) {
          throw new Error("Cannot remove the last Super Admin");
        }
      }
    }

    const nextEmail = data.email ? normalizeAuthEmail(data.email) : undefined;
    if (nextEmail) {
      const clash = await prisma.user.findFirst({
        where: { email: nextEmail, NOT: { id: userId } },
        select: { id: true },
      });
      if (clash) throw new Error("Email already registered");
    }

    const nextPhone = data.phone !== undefined ? (data.phone.trim() ? canonicalizeSignupPhone(data.phone) : data.phone) : undefined;
    if (nextPhone) {
      const taken = await phoneIdentityTaken(nextPhone, { excludeUserId: userId });
      if (taken !== "available") throw new Error("Phone already registered");
    }

    const payload = {
      ...data,
      ...(nextEmail ? { email: nextEmail } : {}),
      ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
    };

    return prisma.user.update({
      where: { id: userId },
      data: payload,
      select: { id: true, name: true, email: true, role: true, status: true },
    });
  }

  async deleteUser(userId: string, actorId?: string | null) {
    const {
      preflightAccountLifecycle,
      suspendAccount,
      permanentlyDeleteAccount,
    } = await import("@/services/ecosystem/account-lifecycle.service");

    const preflight = await preflightAccountLifecycle(userId);
    if (!preflight.exists) throw new Error("User not found");
    if (preflight.isLastSuperAdmin) throw new Error("Cannot delete the last super admin");

    // Preserve legacy behavior for event owners: suspend safely instead of partial destructive delete.
    if (
      preflight.dependencies.ownedEvents > 0 &&
      preflight.dependencies.digitalBusinessCards === 0 &&
      preflight.dependencies.physicalCardsAndAccessories === 0 &&
      preflight.dependencies.financialRecords === 0
    ) {
      const suspended = await suspendAccount(
        userId,
        actorId ?? userId,
        "Suspended instead of hard delete because account owns events"
      );
      return {
        id: userId,
        status: suspended.status,
        lifecycleAction: suspended.actionPerformed,
      };
    }

    if (!preflight.canPermanentlyDelete) {
      throw new Error(
        `Account has active CeleYou digital/physical cards, manufacturing orders, or financial records and cannot be deleted. Suspend, anonymize, or transfer ownership first. (${preflight.blockingReasons.join(" ")})`
      );
    }

    const deleted = await permanentlyDeleteAccount(
      userId,
      actorId ?? userId,
      "Admin user deletion"
    );
    return {
      id: userId,
      status: deleted.status,
      lifecycleAction: deleted.actionPerformed,
    };
  }

  async getPayments(page = 1, limit = 20, status?: string) {
    const where = status ? { status: status as "PENDING" | "SUCCESSFUL" | "FAILED" } : {};

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true, email: true } } },
      }),
      prisma.payment.count({ where }),
    ]);

    // Surface event + payer identity from metadata so CONTRIBUTION / EVENT_GIFT
    // rows are accountable even when payment.userId is null (guest checkout).
    const enriched = payments.map((p) => {
      const meta = (p.metadata ?? null) as Record<string, unknown> | null;
      const eventId = typeof meta?.eventId === "string" ? meta.eventId : null;
      const eventSlug = typeof meta?.eventSlug === "string" ? meta.eventSlug : null;
      const contributor =
        typeof meta?.contributor === "string"
          ? meta.contributor
          : typeof meta?.guestName === "string"
            ? meta.guestName
            : null;
      const payerEmail =
        typeof meta?.payerEmail === "string"
          ? meta.payerEmail
          : typeof meta?.email === "string"
            ? meta.email
            : p.user?.email ?? null;
      return {
        ...p,
        eventId,
        eventSlug,
        contributor,
        payerEmail,
        displayPayer: contributor || p.user?.name || payerEmail || "Guest",
      };
    });

    return { payments: enriched, total, page, limit };
  }

  async getAuditLogs(page = 1, limit = 50, action?: string) {
    const where = action ? { action: action as never } : {};
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true, email: true } } },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { logs, total, page, limit };
  }

  async getSettings() {
    return prisma.adminSetting.findMany({ orderBy: { category: "asc" } });
  }

  async updateSetting(key: string, value: Record<string, unknown>) {
    const jsonValue = value as Prisma.InputJsonValue;
    return prisma.adminSetting.upsert({
      where: { key },
      update: { value: jsonValue },
      create: { key, value: jsonValue, category: key.split(".")[0] },
    });
  }

  async deleteSetting(key: string) {
    return prisma.adminSetting.delete({ where: { key } });
  }

  async getPackages(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      prisma.eventPackage.findMany({
        orderBy: { sortOrder: "asc" },
        skip,
        take: limit,
        include: {
          packageFeatures: {
            select: { featureKey: true, isIncluded: true },
          },
          _count: { select: { events: true } },
        },
      }),
      prisma.eventPackage.count(),
    ]);
    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  private async syncPackageFeatures(packageId: string, featureKeys: string[]) {
    const unique = [...new Set(featureKeys.filter(Boolean))];
    await prisma.eventPackageFeature.deleteMany({ where: { packageId } });
    if (unique.length === 0) return;
    await prisma.eventPackageFeature.createMany({
      data: unique.map((featureKey) => ({
        packageId,
        featureKey,
        isIncluded: true,
      })),
    });
  }

  async createPackage(data: {
    name: string;
    slug?: string;
    description?: string | null;
    price: number;
    currency?: string;
    guestLimit?: number;
    invitationLimit?: number;
    ticketLimit?: number;
    smsCredits?: number;
    whatsappCredits?: number;
    emailCredits?: number;
    features?: string[];
    sortOrder?: number;
    isActive?: boolean;
  }) {
    const slug = data.slug ?? data.name.toLowerCase().replace(/\s+/g, "-");
    const features = data.features ?? [];
    const pkg = await prisma.eventPackage.create({
      data: {
        name: data.name,
        slug,
        description: data.description ?? undefined,
        price: data.price,
        currency: data.currency ?? "GHS",
        guestLimit: data.guestLimit ?? 100,
        invitationLimit: data.invitationLimit ?? 50,
        ticketLimit: data.ticketLimit ?? 500,
        smsCredits: data.smsCredits ?? 0,
        whatsappCredits: data.whatsappCredits ?? 0,
        emailCredits: data.emailCredits ?? 0,
        features: features as Prisma.InputJsonValue,
        sortOrder: data.sortOrder ?? 0,
        isActive: data.isActive ?? true,
      },
    });
    await this.syncPackageFeatures(pkg.id, features);
    return prisma.eventPackage.findUniqueOrThrow({
      where: { id: pkg.id },
      include: {
        packageFeatures: { select: { featureKey: true, isIncluded: true } },
        _count: { select: { events: true } },
      },
    });
  }

  async updatePackage(
    id: string,
    data: Partial<{
      name: string;
      slug: string;
      description: string | null;
      price: number;
      currency: string;
      guestLimit: number;
      invitationLimit: number;
      ticketLimit: number;
      smsCredits: number;
      whatsappCredits: number;
      emailCredits: number;
      features: string[];
      isActive: boolean;
      sortOrder: number;
    }>
  ) {
    const { features, ...rest } = data;
    await prisma.eventPackage.update({
      where: { id },
      data: {
        ...rest,
        ...(features !== undefined ? { features: features as Prisma.InputJsonValue } : {}),
      },
    });
    if (features !== undefined) {
      await this.syncPackageFeatures(id, features);
    }
    return prisma.eventPackage.findUniqueOrThrow({
      where: { id },
      include: {
        packageFeatures: { select: { featureKey: true, isIncluded: true } },
        _count: { select: { events: true } },
      },
    });
  }

  async deletePackage(id: string) {
    const linked = await prisma.event.count({ where: { packageId: id } });
    if (linked > 0) {
      return prisma.eventPackage.update({ where: { id }, data: { isActive: false } });
    }
    return prisma.eventPackage.delete({ where: { id } });
  }

  async getEvents(page = 1, limit = 20, search?: string, status?: string) {
    const where: Prisma.EventWhereInput = {
      ...(status ? { status: status as EventStatus } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search } },
              { hostName: { contains: search } },
              { slug: { contains: search } },
            ],
          }
        : {}),
    };

    const include = {
      organizer: { select: { id: true, name: true, email: true } },
      package: { select: { name: true } },
      _count: { select: { guests: true, tickets: true } },
    } as const;
    const showcaseTitles = showcaseTitleList();
    const pinShowcase = page === 1 && !search;

    if (pinShowcase) {
      const restWhere: Prisma.EventWhereInput = {
        AND: [where, { title: { notIn: showcaseTitles } }],
      };
      const [showcase, rest, total] = await Promise.all([
        prisma.event.findMany({
          where: { AND: [where, { title: { in: showcaseTitles } }] },
          include,
        }),
        prisma.event.findMany({
          where: restWhere,
          take: Math.max(limit - showcaseTitles.length, 1),
          orderBy: { createdAt: "desc" },
          include,
        }),
        prisma.event.count({ where }),
      ]);
      return { events: mergeShowcaseEvents(showcase, rest, limit), total, page, limit };
    }

    const showcaseCount = await prisma.event.count({
      where: { AND: [where, { title: { in: showcaseTitles } }] },
    });
    const skip = Math.max((page - 1) * limit - (search ? 0 : showcaseCount), 0);
    const listWhere: Prisma.EventWhereInput = search
      ? where
      : { AND: [where, { title: { notIn: showcaseTitles } }] };

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where: listWhere,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include,
      }),
      prisma.event.count({ where }),
    ]);

    return { events, total, page, limit };
  }

  async updateEvent(
    id: string,
    data: Partial<{
      title: string;
      status: EventStatus;
      isPublic: boolean;
      isFeatured: boolean;
      hostName: string;
      publicBillboardOverride: "FORCE_PUBLIC" | "FORCE_PRIVATE" | null;
    }>
  ) {
    return prisma.event.update({ where: { id }, data });
  }

  async deleteEvent(id: string) {
    return eventService.deleteEvent(id, { hard: true });
  }

  async getTemplates() {
    return prisma.eventTemplate.findMany({ orderBy: { name: "asc" }, take: 200 });
  }

  async updateLegacyTemplate(id: string, data: { name?: string; isActive?: boolean; category?: string }) {
    return prisma.eventTemplate.update({ where: { id }, data });
  }

  async deleteLegacyTemplate(id: string) {
    return prisma.eventTemplate.update({ where: { id }, data: { isActive: false } });
  }

  slugify(text: string) {
    return `${text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-${generateToken(4)}`;
  }
}

export const adminService = new AdminService();
