import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { TICKET_FORMATS, type TicketFormat } from "@/lib/ticketing-studio/model";

export type DesignedTicketExportMeta = {
  templateId: string;
  title: string;
  format: TicketFormat;
  locale?: string;
  holderName?: string;
  eventTitle?: string;
  venue?: string;
  eventDate?: string;
  ticketClass?: string;
  serial?: string;
  demo?: boolean;
};

/**
 * Wrap a rasterized ticket face (PNG) in a single-page PDF at the template's
 * canvas dimensions. Artwork fidelity comes from the PNG (browser or Studio
 * capture). Metadata footer is Latin-safe via StandardFonts; CJK belongs in
 * the artwork PNG so Chinese/French glyphs render correctly.
 */
export async function buildDesignedTicketPdf(
  artworkPng: Uint8Array,
  meta: DesignedTicketExportMeta
): Promise<Uint8Array> {
  const dims = TICKET_FORMATS[meta.format] ?? TICKET_FORMATS.portrait;
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${meta.title} · Celeventic Ticket`);
  pdf.setAuthor("Celeventic Ticketing");
  pdf.setProducer("Celeventic designed-ticket export");
  pdf.setSubject(
    meta.demo
      ? "Demonstration export — QR is not valid for admission"
      : "Designed ticket export"
  );

  const page = pdf.addPage([dims.width, dims.height]);
  const image = await pdf.embedPng(artworkPng);
  const maxH = dims.height - 72;
  const scale = Math.min(dims.width / image.width, maxH / image.height);
  const drawW = image.width * scale;
  const drawH = image.height * scale;
  const x = (dims.width - drawW) / 2;
  const y = dims.height - drawH - 16;
  page.drawImage(image, { x, y, width: drawW, height: drawH });

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const small = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const footerY = 28;
  const line = [
    meta.serial ? `Serial ${meta.serial}` : null,
    meta.format,
    meta.demo ? "DEMO — not valid for admission" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  page.drawText(line.slice(0, 120), {
    x: 24,
    y: footerY,
    size: 10,
    font: meta.demo ? small : font,
    color: meta.demo ? rgb(0.55, 0.35, 0.05) : rgb(0.2, 0.2, 0.2),
  });
  page.drawText("Celeventic", {
    x: dims.width - 90,
    y: footerY,
    size: 10,
    font,
    color: rgb(0.04, 0.54, 0.51),
  });

  return pdf.save();
}

export function exportFilename(meta: DesignedTicketExportMeta, ext: "pdf" | "png"): string {
  const safe = meta.templateId.replace(/[^a-zA-Z0-9_-]+/g, "-");
  const tag = meta.demo ? "demo" : "ticket";
  return `celeventic-${tag}-${safe}-${meta.format}.${ext}`;
}
