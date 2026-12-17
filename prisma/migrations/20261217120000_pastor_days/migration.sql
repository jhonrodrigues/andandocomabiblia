-- CreateEnum
CREATE TYPE "PastorDayStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'PASTOR';

-- AlterTable
ALTER TABLE "daily_content" ADD COLUMN     "draftAuthorId" TEXT,
ADD COLUMN     "publishedAuthorId" TEXT;

-- CreateTable
CREATE TABLE "pastor_days" (
    "date" DATE NOT NULL,
    "pastorId" TEXT NOT NULL,
    "status" "PastorDayStatus" NOT NULL DEFAULT 'DRAFT',
    "reviewNote" TEXT,
    "submittedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pastor_days_pkey" PRIMARY KEY ("date")
);

-- CreateIndex
CREATE INDEX "pastor_days_pastorId_idx" ON "pastor_days"("pastorId");

-- CreateIndex
CREATE INDEX "pastor_days_status_idx" ON "pastor_days"("status");

-- AddForeignKey
ALTER TABLE "daily_content" ADD CONSTRAINT "daily_content_draftAuthorId_fkey" FOREIGN KEY ("draftAuthorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_content" ADD CONSTRAINT "daily_content_publishedAuthorId_fkey" FOREIGN KEY ("publishedAuthorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pastor_days" ADD CONSTRAINT "pastor_days_pastorId_fkey" FOREIGN KEY ("pastorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

