-- CreateEnum
CREATE TYPE "EbdLessonStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "EbdMaterialKind" AS ENUM ('FILE', 'LINK');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'TEACHER';

-- CreateTable
CREATE TABLE "ebd_lessons" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "slot" "EbdSlot" NOT NULL,
    "teacherId" TEXT,
    "status" "EbdLessonStatus" NOT NULL DEFAULT 'DRAFT',
    "title" TEXT NOT NULL,
    "baseText" TEXT,
    "summary" TEXT,
    "questions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reviewNote" TEXT,
    "submittedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "publishedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ebd_lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ebd_lesson_materials" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "kind" "EbdMaterialKind" NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT,
    "fileName" TEXT,
    "mime" TEXT,
    "bytes" INTEGER,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ebd_lesson_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ebd_lesson_ratings" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ebd_lesson_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ebd_lessons_teacherId_idx" ON "ebd_lessons"("teacherId");

-- CreateIndex
CREATE INDEX "ebd_lessons_status_idx" ON "ebd_lessons"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ebd_lessons_meetingId_slot_key" ON "ebd_lessons"("meetingId", "slot");

-- CreateIndex
CREATE INDEX "ebd_lesson_materials_lessonId_idx" ON "ebd_lesson_materials"("lessonId");

-- CreateIndex
CREATE UNIQUE INDEX "ebd_lesson_ratings_lessonId_userId_key" ON "ebd_lesson_ratings"("lessonId", "userId");

-- AddForeignKey
ALTER TABLE "ebd_lessons" ADD CONSTRAINT "ebd_lessons_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "ebd_meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_lessons" ADD CONSTRAINT "ebd_lessons_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_lessons" ADD CONSTRAINT "ebd_lessons_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_lesson_materials" ADD CONSTRAINT "ebd_lesson_materials_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "ebd_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_lesson_ratings" ADD CONSTRAINT "ebd_lesson_ratings_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "ebd_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_lesson_ratings" ADD CONSTRAINT "ebd_lesson_ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
