-- AlterTable
ALTER TABLE "ebd_meetings" ADD COLUMN     "reminderSentAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ebd_lesson_notes" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ebd_lesson_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ebd_lesson_notes_userId_idx" ON "ebd_lesson_notes"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ebd_lesson_notes_lessonId_userId_key" ON "ebd_lesson_notes"("lessonId", "userId");

-- AddForeignKey
ALTER TABLE "ebd_lesson_notes" ADD CONSTRAINT "ebd_lesson_notes_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "ebd_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_lesson_notes" ADD CONSTRAINT "ebd_lesson_notes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
