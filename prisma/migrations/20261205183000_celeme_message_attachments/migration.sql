-- AlterTable
ALTER TABLE "user_messages" ADD COLUMN "attachmentId" TEXT;

-- CreateIndex
CREATE INDEX "user_messages_attachmentId_idx" ON "user_messages"("attachmentId");
