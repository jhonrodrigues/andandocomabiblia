-- CreateEnum
CREATE TYPE "PushPlatform" AS ENUM ('ANDROID', 'IOS');

-- AlterTable
ALTER TABLE "push_broadcasts" ADD COLUMN     "platform" "PushPlatform",
ADD COLUMN     "userIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
