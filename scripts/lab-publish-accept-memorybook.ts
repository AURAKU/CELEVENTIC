/**
 * Lab-only: ensure accept-mb-nana-yaa has an immutable published revision for PDF export.
 * Refuses non-lab DATABASE_URL values.
 */
import { PrismaClient } from "@prisma/client";
import { memoryBookService } from "../src/server/memorybook/service";

const PUBLIC_ID = "accept-mb-nana-yaa";

function assertLabDb(url: string) {
  if (!url || /production\.db|hostinger|prod\.db/i.test(url)) {
    throw new Error("Refusing: DATABASE_URL is missing or production-like");
  }
  if (!url.includes("integration-test.db") && !url.includes("/tmp/")) {
    throw new Error("Refusing: DATABASE_URL is not the integration lab DB");
  }
}

async function main() {
  const url = process.env.DATABASE_URL || "";
  assertLabDb(url);
  const prisma = new PrismaClient();
  try {
    const organizer = await prisma.user.findUnique({ where: { email: "accept.organizer@celeventic.test" } });
    if (!organizer) throw new Error("organizer missing");
    const book = await prisma.memoryBook.findUnique({ where: { publicId: PUBLIC_ID } });
    if (!book) throw new Error("book missing");
    const event = await prisma.event.findUnique({ where: { id: book.eventId } });
    if (!event) throw new Error("event missing");
    console.log(
      JSON.stringify({
        bookStatus: book.status,
        publishedRevisionId: book.publishedRevisionId,
        eventType: event.eventType,
      })
    );

    const pageCount = await prisma.memoryBookPage.count({ where: { bookId: book.id } });
    if (pageCount === 0) {
      await prisma.memoryBookPage.create({
        data: {
          bookId: book.id,
          sortOrder: 0,
          pageType: "COVER",
          layoutJson: { template: "cover" },
          blocksJson: [
            { type: "heading", text: "Nana Yaa" },
            { type: "text", text: "Remembrance pages for founder acceptance." },
          ],
        },
      });
      console.log("created_cover_page");
    }

    const published = await memoryBookService.publish(PUBLIC_ID, {
      userId: organizer.id,
      role: organizer.role,
    });
    console.log(
      JSON.stringify({
        ok: true,
        publicId: published.publicId,
        status: published.status,
        publishedRevisionId: published.publishedRevisionId,
      })
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
