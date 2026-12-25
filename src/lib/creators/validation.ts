import type { TemplateBlock, TemplateCanvas } from "@/types/template-engine";
import {
  CREATOR_SELECTABLE_LICENSE_TYPES,
  TEMPLATE_LICENSE_TYPES,
  type TemplateLicenseType,
} from "./licenses";
import { parseCreatorSellingPrice, type MarketplacePriceBounds } from "./pricing";
import { sanitizeTemplateBlocks } from "./sanitize";
import { validateCreatorQrSafety } from "./qr-safety";
import { CREATOR_PREVIEW_QR_TOKEN } from "./synthetic-preview";

export interface TemplateValidationIssue {
  code: string;
  field?: string;
  message: string;
}

export interface TemplateValidationInput {
  name: string;
  description?: string | null;
  category: string;
  style: string;
  productType: string;
  licenseType: string;
  priceMinor: number;
  canvas: TemplateCanvas;
  blocks: TemplateBlock[];
  rightsConfirmed: boolean;
  originOfficial?: boolean;
  currency?: string;
  priceBounds?: MarketplacePriceBounds;
}

export const CREATOR_ALLOWED_PRODUCT_TYPES = ["INVITATION", "TICKET", "FLYER"] as const;

export function validateCreatorTemplate(input: TemplateValidationInput): TemplateValidationIssue[] {
  const issues: TemplateValidationIssue[] = [];
  const name = input.name.trim();
  if (name.length < 3) {
    issues.push({ code: "name_required", field: "name", message: "Give the template a name of at least 3 characters." });
  }
  if (!input.category.trim()) {
    issues.push({ code: "category_required", field: "category", message: "Choose a catalogue category." });
  }
  if (!input.style.trim()) {
    issues.push({ code: "style_required", field: "style", message: "Choose a style." });
  }
  if (!(CREATOR_ALLOWED_PRODUCT_TYPES as readonly string[]).includes(input.productType)) {
    issues.push({
      code: "product_type",
      field: "productType",
      message: "Creators may publish invitation, ticket, or flyer templates.",
    });
  }
  if (!(TEMPLATE_LICENSE_TYPES as readonly string[]).includes(input.licenseType)) {
    issues.push({ code: "license_type", field: "licenseType", message: "Choose a supported license." });
  } else if (
    !(CREATOR_SELECTABLE_LICENSE_TYPES as readonly string[]).includes(input.licenseType) &&
    input.licenseType === "SUBSCRIPTION"
  ) {
    issues.push({
      code: "license_not_live",
      field: "licenseType",
      message: "Template subscription billing is not live. Choose free, premium, exclusive, commercial, or per-event.",
    });
  }
  const licenseType = input.licenseType as TemplateLicenseType;
  const parsedPrice = parseCreatorSellingPrice({
    licenseType,
    priceMinor: input.priceMinor,
    currency: input.currency ?? "GHS",
    bounds: input.priceBounds,
  });
  if (!parsedPrice.ok) {
    issues.push({ code: parsedPrice.code, field: "price", message: parsedPrice.message });
  }
  if (!input.rightsConfirmed && !input.originOfficial) {
    issues.push({
      code: "rights_confirmation",
      field: "rightsConfirmed",
      message: "Confirm you have the rights to publish this design.",
    });
  }
  if (!input.canvas?.width || !input.canvas?.height) {
    issues.push({ code: "canvas", field: "canvas", message: "The canvas needs a width and height." });
  }
  if (!Array.isArray(input.blocks) || input.blocks.length === 0) {
    issues.push({ code: "blocks", field: "blocks", message: "Add at least one design block." });
  }

  const sanitized = sanitizeTemplateBlocks(input.blocks ?? []);
  for (const message of sanitized.issues) {
    issues.push({ code: "unsafe_markup", message });
  }

  const qrIssues = validateCreatorQrSafety({
    productType: input.productType,
    canvas: input.canvas,
    blocks: sanitized.blocks.map((block) =>
      block.type === "qr"
        ? { ...block, content: block.content || CREATOR_PREVIEW_QR_TOKEN, locked: true }
        : block
    ),
  });
  for (const issue of qrIssues) {
    issues.push({ code: issue.code, message: issue.message });
  }

  return issues;
}
