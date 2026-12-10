import type { Metadata } from "next";
import { BibleExplorer } from "@/components/reader/BibleExplorer";
import { PageHead } from "@/components/ui/primitives";
import { requirePageUser } from "@/modules/accounts/guards";
import { BOOKS } from "@/modules/bible/canon";
import { listActiveEditions, resolveEdition } from "@/modules/bible/service";
import { getPreference } from "@/modules/reading/personal";

export const metadata: Metadata = { title: "Explorar a Bíblia" };

export default async function ExploreBiblePage() {
  const user = await requirePageUser();
  const [editions, preference] = await Promise.all([listActiveEditions(), getPreference(user.id)]);
  const edition = await resolveEdition(preference?.editionCode);
  return <><PageHead title="Explorar a Bíblia" detail="Escolha o que deseja ler." back="/biblia" />
    {editions.length ? <BibleExplorer books={BOOKS.map(({ id, name, chapters }) => ({ id, name, chapters }))} editions={editions} initialEdition={edition?.code ?? null} /> : <p className="empty">Nenhuma edição está disponível no momento.</p>}
  </>;
}
