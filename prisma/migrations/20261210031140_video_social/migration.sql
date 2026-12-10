-- CreateTable
CREATE TABLE "video_likes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_likes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_saves" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoKey" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_saves_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_comments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoKey" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "hiddenAt" TIMESTAMP(3),
    "hiddenById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_comment_reports" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_comment_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "video_likes_videoKey_idx" ON "video_likes"("videoKey");

-- CreateIndex
CREATE UNIQUE INDEX "video_likes_userId_videoKey_key" ON "video_likes"("userId", "videoKey");

-- CreateIndex
CREATE INDEX "video_saves_userId_createdAt_idx" ON "video_saves"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "video_saves_userId_videoKey_key" ON "video_saves"("userId", "videoKey");

-- CreateIndex
CREATE INDEX "video_comments_videoKey_hidden_createdAt_idx" ON "video_comments"("videoKey", "hidden", "createdAt");

-- CreateIndex
CREATE INDEX "video_comments_hidden_createdAt_idx" ON "video_comments"("hidden", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "video_comment_reports_commentId_userId_key" ON "video_comment_reports"("commentId", "userId");

-- AddForeignKey
ALTER TABLE "video_likes" ADD CONSTRAINT "video_likes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_saves" ADD CONSTRAINT "video_saves_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_comments" ADD CONSTRAINT "video_comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_comment_reports" ADD CONSTRAINT "video_comment_reports_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "video_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_comment_reports" ADD CONSTRAINT "video_comment_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
