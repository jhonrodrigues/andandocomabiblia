-- Edições com texto embarcado em data/bible/ (sem API externa). A autorização de uso segue PENDING.
UPDATE "bible_editions" SET "isDefault" = false, "isActive" = false, "updatedAt" = now();

INSERT INTO "bible_editions" ("id", "code", "name", "sourceId", "isActive", "isDefault", "sourceNote", "updatedAt")
VALUES
  (gen_random_uuid(), 'NVI', 'Nova Versão Internacional', 'local:nvi', true, true, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'A21', 'Almeida Século 21', 'local:a21', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'AA', 'Almeida Revisada Imprensa Bíblica', 'local:aa', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'ACF', 'Almeida Corrigida e Revisada Fiel', 'local:acf', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'ARA', 'Almeida Revista e Atualizada', 'local:ara', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'ARC', 'Almeida Revista e Corrigida', 'local:arc', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'BKJ', 'King James Fiel', 'local:bkj', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'KJA', 'King James Atualizada', 'local:kja', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'NAA', 'Nova Almeida Atualizada', 'local:naa', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'NBV', 'Nova Bíblia Viva 2007', 'local:nbv', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'NTLH', 'Nova Tradução na Linguagem de Hoje', 'local:ntlh', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'NVI2011', 'Nova Versão Internacional 2011', 'local:nvi2011', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'NVT', 'Nova Versão Transformadora', 'local:nvt', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'OL', 'O Livro', 'local:ol', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'RC69', 'Almeida Revista e Corrigida 1969', 'local:rc69', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'TB', 'Tradução Brasileira', 'local:tb', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now()),
  (gen_random_uuid(), 'VFL', 'Versão Fácil de Ler', 'local:vfl', true, false, 'Texto local (thiagobodruk/bible). Autorização de uso pendente.', now())
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name", "sourceId" = EXCLUDED."sourceId", "isActive" = true,
  "isDefault" = EXCLUDED."isDefault", "sourceNote" = EXCLUDED."sourceNote", "updatedAt" = now();
