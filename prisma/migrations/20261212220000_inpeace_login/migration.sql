ALTER TABLE "users" ADD COLUMN "inpeaceId" TEXT, ADD COLUMN "inpeacePessoaId" TEXT;
CREATE UNIQUE INDEX "users_inpeaceId_key" ON "users"("inpeaceId");
CREATE UNIQUE INDEX "users_inpeacePessoaId_key" ON "users"("inpeacePessoaId");
