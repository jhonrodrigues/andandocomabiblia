-- O token do QR precisa ser reexibido no telão; deixa de ser hash.
ALTER TABLE "ebd_sessions" DROP COLUMN "tokenHash";
ALTER TABLE "ebd_sessions" ADD COLUMN "token" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ebd_sessions" ALTER COLUMN "token" DROP DEFAULT;
CREATE UNIQUE INDEX "ebd_sessions_token_key" ON "ebd_sessions"("token");
