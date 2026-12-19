// Verificação com a API.Bible REAL: abre Gênesis 1 e Salmos 23 de cada edição ativa.
// Sai com 2 (pendente) se a chave não estiver configurada, 3 no servidor de teste e 1 se alguma edição falhar.
import { getBibleProvider, getBibleProviderStatus, BibleProviderError } from "../src/integrations/bible";
import { db } from "../src/lib/db";

async function main() {
  const status = getBibleProviderStatus();
  if (status.simulated) {
    console.log("PENDENTE: BIBLE_API_SIMULATED=true usa o servidor de teste. Deixe vazio para validar a API real.");
    return 3;
  }
  if (!status.configured) {
    console.log("PENDENTE: BIBLE_API_TOKEN não configurado. Nada foi validado.");
    return 2;
  }
  let failed = false;
  for (const { code, sourceId } of await db.bibleEdition.findMany({ where: { isActive: true }, orderBy: { code: "asc" } })) {
    try {
      const provider = getBibleProvider(sourceId);
      const genesis = await provider.getChapter(sourceId, 1, 1);
      const psalm = await provider.getChapter(sourceId, 19, 23);
      if (!genesis.verses.length || !psalm.verses.length) throw new Error("capítulo sem versículos");
      console.log(`OK ${code}: Gênesis 1 com ${genesis.verses.length} versículos, Salmos 23 com ${psalm.verses.length}`);
      console.log(`   Salmos 23:1 ${psalm.verses[0].text.trim()}`);
      console.log(`   Direitos: ${genesis.copyright ?? "AUSENTE"}`);
    } catch (e) {
      failed = true;
      const error = e instanceof BibleProviderError ? `${e.code}${e.status ? ` ${e.status}` : ""}` : "erro";
      console.error(`FALHOU ${code} (${error}): ${(e as Error).message}`);
    }
  }
  return failed ? 1 : 0;
}

main().then((code) => process.exit(code));
