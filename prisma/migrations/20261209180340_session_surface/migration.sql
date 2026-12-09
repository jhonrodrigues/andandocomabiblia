-- CreateEnum
CREATE TYPE "SessionSurface" AS ENUM ('MEMBER', 'ADMIN');

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "surface" "SessionSurface" NOT NULL DEFAULT 'MEMBER';
