import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { withCeleMarketStore } from "@/lib/celemarket/store";
import { audit } from "@/lib/celemarket/domain";
import { listPublicCatalogue } from "@/services/celeyou-hardware/commerce.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [merchants, products, vendors, bookings, unpaid, disputes] = await Promise.all([
    prisma.commerceMerchant.count().catch(() => 0),
    prisma.commerceProduct.count().catch(() => 0),
    prisma.vendor.count().catch(() => 0),
    prisma.vendorBooking.count().catch(() => 0),
    prisma.commerceUnpaidOrder.count().catch(() => 0),
    prisma.marketplaceDispute.count().catch(() => 0),
  ]);

  const hardware = await listPublicCatalogue({}).catch(() => ({ products: [] as unknown[] }));
  const file = await withCeleMarketStore((store) => store.read());

  return NextResponse.json({
    success: true,
    data: {
      merchants,
      products,
      vendors,
      bookings,
      unpaidOrders: unpaid,
      disputes,
      hardwareListings: hardware.products.length,
      businesses: file.businesses.length,
      rfqs: file.rfqs.length,
      campaigns: file.campaigns.length,
      reports: file.reports,
      rfqRows: file.rfqs.slice(0, 40),
      campaignRows: file.campaigns.slice(0, 40),
      businessRows: file.businesses.slice(0, 40).map((row) => ({
        id: row.id,
        displayName: row.displayName,
        businessType: row.businessType,
        verificationStatus: row.verificationStatus,
      })),
      audit: file.audit.slice(0, 40),
      honesty: {
        liveMoney: false,
        escrow: false,
        unrestrictedSql: false,
        unrestrictedShell: false,
      },
    },
  });
}

const actionSchema = z.object({
  action: z.enum([
    "investigate_report",
    "resolve_report",
    "dismiss_report",
    "cancel_group_buy",
    "verify_group_buy_price",
  ]),
  id: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const body = actionSchema.parse(await req.json());
    const result = await withCeleMarketStore((store) => {
      const data = store.read();
      if (body.action === "cancel_group_buy") {
        const campaign = data.campaigns.find((row) => row.id === body.id);
        if (!campaign) throw new Error("Campaign not found");
        campaign.status = "CANCELLED";
        campaign.paymentTaken = false;
        audit(data, session.user.id, "admin.group_buy.cancel", campaign.id);
        store.write(data);
        return campaign;
      }
      if (body.action === "verify_group_buy_price") {
        const campaign = data.campaigns.find((row) => row.id === body.id);
        if (!campaign) throw new Error("Campaign not found");
        if (campaign.status === "CANCELLED") throw new Error("Cancelled campaigns cannot be verified");
        campaign.verifiedPrice = true;
        campaign.paymentTaken = false;
        audit(data, session.user.id, "admin.group_buy.verify_price", campaign.id);
        store.write(data);
        return campaign;
      }
      const report = data.reports.find((row) => row.id === body.id);
      if (!report) throw new Error("Report not found");
      report.status =
        body.action === "investigate_report"
          ? "INVESTIGATING"
          : body.action === "resolve_report"
            ? "RESOLVED"
            : "DISMISSED";
      audit(data, session.user.id, `admin.report.${report.status.toLowerCase()}`, report.id);
      store.write(data);
      return report;
    });
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Admin action failed" },
      { status: 400 }
    );
  }
}
