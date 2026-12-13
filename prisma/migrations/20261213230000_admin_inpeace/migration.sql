ALTER TABLE "users" ADD COLUMN "adminInpeaceId" TEXT;
CREATE UNIQUE INDEX "users_adminInpeaceId_key" ON "users"("adminInpeaceId");
ALTER TABLE "sessions" ADD COLUMN "adminInpeaceId" TEXT;
