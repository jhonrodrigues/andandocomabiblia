-- Só as edições licenciadas na API.Bible ficam ativas; os textos locais sem autorização saem do ar.
UPDATE "bible_editions" SET "isDefault" = false, "isActive" = false, "cacheAllowed" = false, "rightsStatus" = 'PENDING', "updatedAt" = now();

INSERT INTO "bible_editions" ("id", "code", "name", "sourceId", "isActive", "isDefault", "rightsStatus", "cacheAllowed", "sourceNote", "updatedAt")
VALUES
  (gen_random_uuid(), 'NVI', 'Nova Versão Internacional', 'api.bible:35b94e98b2e3a01a-01', true, true, 'CONFIRMED', true, 'API.Bible · Biblica, Inc.', now()),
  (gen_random_uuid(), 'NVT', 'Nova Versão Transformadora', 'api.bible:41a6caa722a21d88-01', true, false, 'CONFIRMED', true, 'API.Bible · Tyndale House Publishers', now()),
  (gen_random_uuid(), 'ARA', 'Almeida Revista e Atualizada', 'api.bible:afc24de218ef6e38-01', true, false, 'CONFIRMED', true, 'API.Bible · Sociedade Bíblica do Brasil', now())
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name", "sourceId" = EXCLUDED."sourceId", "isActive" = true, "isDefault" = EXCLUDED."isDefault",
  "rightsStatus" = EXCLUDED."rightsStatus", "cacheAllowed" = true, "sourceNote" = EXCLUDED."sourceNote", "updatedAt" = now();

-- O cache passa a guardar também o aviso de direitos; o conteúdo é refeito na próxima leitura.
DELETE FROM "bible_chapter_cache";
