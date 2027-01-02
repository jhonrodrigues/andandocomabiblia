CREATE TABLE "moments" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "date" DATE NOT NULL,
  "body" TEXT NOT NULL DEFAULT '', "reflection1" TEXT NOT NULL DEFAULT '',
  "reflection2" TEXT NOT NULL DEFAULT '', "reflection3" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "moments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "moments_userId_date_key" ON "moments"("userId", "date");
ALTER TABLE "moments" ADD CONSTRAINT "moments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "moment_verses" (
  "id" TEXT NOT NULL, "momentId" TEXT NOT NULL, "bookId" INTEGER NOT NULL,
  "chapter" INTEGER NOT NULL, "verse" INTEGER NOT NULL, "editionCode" TEXT NOT NULL,
  "reference" TEXT NOT NULL, "verseText" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "moment_verses_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "moment_verses_momentId_bookId_chapter_verse_key" ON "moment_verses"("momentId", "bookId", "chapter", "verse");
ALTER TABLE "moment_verses" ADD CONSTRAINT "moment_verses_momentId_fkey" FOREIGN KEY ("momentId") REFERENCES "moments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
