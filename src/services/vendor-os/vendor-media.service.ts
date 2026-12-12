import { prisma } from "@/lib/prisma";
import { clampPage, parsePaginationInput } from "@/lib/pagination";
import { vendorPlanService } from "@/services/vendor-os/vendor-plan.service";

const ALLOWED_IMAGE = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const ALLOWED_VIDEO = ["video/mp4", "video/webm", "video/quicktime"];
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 25 * 1024 * 1024;

/** Portfolio grid size. Matches the public vendor grid and the vendor portal. */
export const VENDOR_PORTFOLIO_PAGE_SIZE = 12;

const portfolioSelect = {
  id: true,
  type: true,
  url: true,
  thumbnailUrl: true,
  caption: true,
  sortOrder: true,
  createdAt: true,
} as const;

/** Page window for a vendor portfolio. An empty portfolio stays on page 1. */
export function vendorPortfolioWindow(page: number, limit: number, total: number) {
  const count = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const pages = count === 0 ? 1 : Math.ceil(count / limit);
  const current = Math.min(clampPage(page), pages);
  return { page: current, pages, skip: (current - 1) * limit, limit };
}

export class VendorMediaService {
  validateFile(type: string, sizeBytes: number) {
    const isImage = ALLOWED_IMAGE.includes(type);
    const isVideo = ALLOWED_VIDEO.includes(type);
    if (!isImage && !isVideo) return { valid: false, reason: "Unsupported file type" };
    if (isImage && sizeBytes > MAX_IMAGE) return { valid: false, reason: "Image max 10MB" };
    if (isVideo && sizeBytes > MAX_VIDEO) return { valid: false, reason: "Video max 25MB" };
    return { valid: true, mediaType: isImage ? "image" as const : "video" as const };
  }

  async addMedia(vendorId: string, data: { url: string; type: string; caption?: string; sizeBytes: number }) {
    const check = await vendorPlanService.canUpload(vendorId, data.type as "image" | "video", data.sizeBytes);
    if (!check.allowed) throw new Error(check.reason);

    const count = await prisma.vendorMedia.count({ where: { vendorId } });
    return prisma.vendorMedia.create({
      data: {
        vendorId,
        type: data.type,
        url: data.url,
        caption: data.caption,
        sizeBytes: data.sizeBytes,
        sortOrder: count,
        status: "active",
      },
    });
  }

  async deleteMedia(vendorId: string, mediaId: string) {
    return prisma.vendorMedia.updateMany({
      where: { id: mediaId, vendorId },
      data: { status: "removed" },
    });
  }

  /**
   * One page of active portfolio media.
   * Count first so a page past the end returns the last page instead of an empty grid.
   */
  async listActiveMedia(
    vendorId: string,
    input?: { page?: number | string | null; limit?: number | string | null }
  ) {
    const requested = parsePaginationInput(
      { page: input?.page, limit: VENDOR_PORTFOLIO_PAGE_SIZE },
      { limit: VENDOR_PORTFOLIO_PAGE_SIZE, maxLimit: VENDOR_PORTFOLIO_PAGE_SIZE }
    );
    const where = { vendorId, status: "active" as const };
    const total = await prisma.vendorMedia.count({ where });
    const window = vendorPortfolioWindow(requested.page, requested.limit, total);
    const items = await prisma.vendorMedia.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }, { id: "desc" }],
      skip: window.skip,
      take: window.limit,
      select: portfolioSelect,
    });
    return {
      items,
      total,
      page: window.page,
      pages: window.pages,
      limit: window.limit,
    };
  }

  async getUsage(vendorId: string) {
    const [limits, usage] = await Promise.all([
      vendorPlanService.getVendorLimits(vendorId),
      vendorPlanService.getVendorUsage(vendorId),
    ]);
    return { limits, usage };
  }
}

export const vendorMediaService = new VendorMediaService();
