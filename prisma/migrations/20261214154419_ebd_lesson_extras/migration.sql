-- AlterTable
ALTER TABLE "ebd_lessons" ADD COLUMN     "challenge" TEXT,
ADD COLUMN     "keyVerses" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "memoryVerse" TEXT;

-- CreateTable
CREATE TABLE "ebd_challenges_done" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ebd_challenges_done_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ebd_challenges_done_userId_idx" ON "ebd_challenges_done"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ebd_challenges_done_lessonId_userId_key" ON "ebd_challenges_done"("lessonId", "userId");

-- AddForeignKey
ALTER TABLE "ebd_challenges_done" ADD CONSTRAINT "ebd_challenges_done_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "ebd_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_challenges_done" ADD CONSTRAINT "ebd_challenges_done_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
