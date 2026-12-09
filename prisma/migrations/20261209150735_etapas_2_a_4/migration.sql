-- CreateEnum
CREATE TYPE "EbdSlot" AS ENUM ('MORNING', 'EVENING');

-- CreateEnum
CREATE TYPE "ContentKind" AS ENUM ('DEVOTIONAL', 'VIDEO', 'VERSE');

-- CreateTable
CREATE TABLE "rate_limit_hits" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rate_limit_hits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "ebd_meetings" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ebd_meetings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ebd_sessions" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "slot" "EbdSlot" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "openedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ebd_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ebd_attendances" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "checkedInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ebd_attendances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ebd_assignments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slot" "EbdSlot" NOT NULL,

    CONSTRAINT "ebd_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_content" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "kind" "ContentKind" NOT NULL,
    "draftTitle" TEXT,
    "draftBody" TEXT,
    "draftEdition" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "publishedTitle" TEXT,
    "publishedBody" TEXT,
    "publishedEdition" TEXT,
    "publishedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "daily_content_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_preferences" (
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "time" TEXT NOT NULL DEFAULT '07:00',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "push_preferences_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiredAt" TIMESTAMP(3),

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_deliveries" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rate_limit_hits_key_createdAt_idx" ON "rate_limit_hits"("key", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ebd_meetings_date_key" ON "ebd_meetings"("date");

-- CreateIndex
CREATE UNIQUE INDEX "ebd_sessions_tokenHash_key" ON "ebd_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "ebd_sessions_meetingId_slot_idx" ON "ebd_sessions"("meetingId", "slot");

-- CreateIndex
CREATE INDEX "ebd_attendances_sessionId_idx" ON "ebd_attendances"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "ebd_attendances_userId_meetingId_key" ON "ebd_attendances"("userId", "meetingId");

-- CreateIndex
CREATE UNIQUE INDEX "ebd_assignments_userId_slot_key" ON "ebd_assignments"("userId", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "daily_content_date_kind_key" ON "daily_content"("date", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");

-- CreateIndex
CREATE INDEX "push_subscriptions_userId_idx" ON "push_subscriptions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "push_deliveries_userId_date_key" ON "push_deliveries"("userId", "date");

-- AddForeignKey
ALTER TABLE "ebd_sessions" ADD CONSTRAINT "ebd_sessions_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "ebd_meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_sessions" ADD CONSTRAINT "ebd_sessions_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_attendances" ADD CONSTRAINT "ebd_attendances_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_attendances" ADD CONSTRAINT "ebd_attendances_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "ebd_meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_attendances" ADD CONSTRAINT "ebd_attendances_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ebd_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebd_assignments" ADD CONSTRAINT "ebd_assignments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_preferences" ADD CONSTRAINT "push_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_deliveries" ADD CONSTRAINT "push_deliveries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
