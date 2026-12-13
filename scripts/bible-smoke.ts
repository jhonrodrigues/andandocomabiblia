// Verificação com a configuração REAL do provedor: lista livros e abre um capítulo.
// Sai com 2 (pendente) se a integração não estiver configurada e com 1 se falhar.
// Se BIBLE_API_SIMULATED=true, o resultado NÃO valida a API real.
import { getBibleProvider, getBibleProviderStatus, BibleProviderError } from "../src/integrations/bible";

async function main() {
  const status = getBibleProviderStatus();
  if (!status.configured) {
    console.log("PENDENTE: BIBLE_API_PROVIDER e BIBLE_API_BASE_URL não configurados. Nada foi validado.");
    process.exit(2);
  }
  const edition = process.argv[2] ?? "ARA";
  const provider = getBibleProvider(edition);
  console.log(`Provedor: ${provider.id} @ ${status.baseUrlHost} · token ${status.authConfigured ? "configurado" : "ausente"}`);
  try {
    const books = await provider.listBooks(edition);
    console.log(`Livros (${edition}): ${books.length}`);
    const verses = await provider.getChapter(edition, 1, 1);
    console.log(`Gênesis 1 (${edition}): ${verses.length} versículos, primeiro número ${verses[0]?.verse}`);
  } catch (e) {
    const code = e instanceof BibleProviderError ? e.code : "erro";
    console.error(`FALHOU (${code}): ${(e as Error).message}`);
    process.exit(1);
  }
  if (provider.simulated) {
    console.log("ATENÇÃO: BIBLE_API_SIMULATED=true. Isto foi o fixture local, NÃO a API real. Validação real pendente.");
    process.exit(3);
  }
  console.log("OK: contrato respondeu. Registre o resultado antes de marcar a integração como validada.");
}

main();
