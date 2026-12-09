-- AlterEnum
ALTER TYPE "VideoAssetStatus" ADD VALUE 'UPLOADING';

-- AlterTable
ALTER TABLE "video_assets" ADD COLUMN     "leaseToken" TEXT;
