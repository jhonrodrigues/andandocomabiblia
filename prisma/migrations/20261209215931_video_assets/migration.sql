-- CreateEnum
CREATE TYPE "VideoAssetStatus" AS ENUM ('QUEUED', 'PROCESSING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "video_assets" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "createdById" TEXT NOT NULL,
    "status" "VideoAssetStatus" NOT NULL DEFAULT 'QUEUED',
    "duration" DOUBLE PRECISION,
    "inputBytes" BIGINT NOT NULL,
    "outputBytes" BIGINT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "video_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "video_assets_status_createdAt_idx" ON "video_assets"("status", "createdAt");
