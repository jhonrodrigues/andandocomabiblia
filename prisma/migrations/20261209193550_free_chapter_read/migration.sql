-- CreateTable
CREATE TABLE "free_chapter_reads" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bookId" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "free_chapter_reads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "free_chapter_reads_userId_bookId_chapter_key" ON "free_chapter_reads"("userId", "bookId", "chapter");

-- AddForeignKey
ALTER TABLE "free_chapter_reads" ADD CONSTRAINT "free_chapter_reads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
