-- CreateEnum
CREATE TYPE "Role" AS ENUM ('MEMBER', 'ADMIN', 'CONTENT', 'EBD_TEAM', 'COORDINATOR');

-- CreateEnum
CREATE TYPE "HighlightColor" AS ENUM ('amber', 'moss', 'sky', 'rose', 'violet');

-- CreateEnum
CREATE TYPE "RevisionStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'SUPERSEDED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "roles" "Role"[] DEFAULT ARRAY['MEMBER']::"Role"[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userAgent" TEXT,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bible_editions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'pt-BR',
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "rightsStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "cacheAllowed" BOOLEAN NOT NULL DEFAULT false,
    "sourceNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bible_editions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bible_chapter_cache" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "bookId" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bible_chapter_cache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reader_preferences" (
    "userId" TEXT NOT NULL,
    "editionCode" TEXT,
    "fontSize" INTEGER NOT NULL DEFAULT 18,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reader_preferences_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "reading_positions" (
    "userId" TEXT NOT NULL,
    "bookId" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL,
    "editionCode" TEXT,
    "planDate" DATE,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reading_positions_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "verse_highlights" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bookId" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL,
    "verse" INTEGER NOT NULL,
    "color" "HighlightColor" NOT NULL DEFAULT 'amber',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verse_highlights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_verses" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bookId" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL,
    "verse" INTEGER NOT NULL,
    "editionCode" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "verseText" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_verses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reading_plans" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "startDate" DATE NOT NULL,
    "durationDays" INTEGER NOT NULL DEFAULT 365,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "publishedRevisionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reading_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_revisions" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "status" "RevisionStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT,
    "publishedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "plan_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_revision_chapters" (
    "id" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "position" INTEGER NOT NULL,
    "bookId" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL,

    CONSTRAINT "plan_revision_chapters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reading_progress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "bookId" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reading_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "bible_editions_code_key" ON "bible_editions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "bible_chapter_cache_provider_sourceId_bookId_chapter_key" ON "bible_chapter_cache"("provider", "sourceId", "bookId", "chapter");

-- CreateIndex
CREATE INDEX "verse_highlights_userId_bookId_chapter_idx" ON "verse_highlights"("userId", "bookId", "chapter");

-- CreateIndex
CREATE UNIQUE INDEX "verse_highlights_userId_bookId_chapter_verse_key" ON "verse_highlights"("userId", "bookId", "chapter", "verse");

-- CreateIndex
CREATE INDEX "saved_verses_userId_bookId_chapter_idx" ON "saved_verses"("userId", "bookId", "chapter");

-- CreateIndex
CREATE UNIQUE INDEX "saved_verses_userId_bookId_chapter_verse_key" ON "saved_verses"("userId", "bookId", "chapter", "verse");

-- CreateIndex
CREATE UNIQUE INDEX "reading_plans_slug_key" ON "reading_plans"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "reading_plans_publishedRevisionId_key" ON "reading_plans"("publishedRevisionId");

-- CreateIndex
CREATE INDEX "plan_revisions_planId_status_idx" ON "plan_revisions"("planId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "plan_revisions_planId_number_key" ON "plan_revisions"("planId", "number");

-- CreateIndex
CREATE INDEX "plan_revision_chapters_revisionId_date_idx" ON "plan_revision_chapters"("revisionId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "plan_revision_chapters_revisionId_date_position_key" ON "plan_revision_chapters"("revisionId", "date", "position");

-- CreateIndex
CREATE UNIQUE INDEX "plan_revision_chapters_revisionId_date_bookId_chapter_key" ON "plan_revision_chapters"("revisionId", "date", "bookId", "chapter");

-- CreateIndex
CREATE INDEX "reading_progress_planId_userId_idx" ON "reading_progress"("planId", "userId");

-- CreateIndex
CREATE INDEX "reading_progress_userId_date_idx" ON "reading_progress"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "reading_progress_userId_planId_date_bookId_chapter_key" ON "reading_progress"("userId", "planId", "date", "bookId", "chapter");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entityId_idx" ON "audit_logs"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reader_preferences" ADD CONSTRAINT "reader_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reading_positions" ADD CONSTRAINT "reading_positions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verse_highlights" ADD CONSTRAINT "verse_highlights_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_verses" ADD CONSTRAINT "saved_verses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reading_plans" ADD CONSTRAINT "reading_plans_publishedRevisionId_fkey" FOREIGN KEY ("publishedRevisionId") REFERENCES "plan_revisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_revisions" ADD CONSTRAINT "plan_revisions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "reading_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_revisions" ADD CONSTRAINT "plan_revisions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_revisions" ADD CONSTRAINT "plan_revisions_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_revision_chapters" ADD CONSTRAINT "plan_revision_chapters_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "plan_revisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_planId_fkey" FOREIGN KEY ("planId") REFERENCES "reading_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
