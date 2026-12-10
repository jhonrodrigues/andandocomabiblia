import type { Metadata } from "next";
import { SavedList } from "@/components/reader/SavedList";
import { PageHead } from "@/components/ui/primitives";
import { requirePageUser } from "@/modules/accounts/guards";
import { listSavedGrouped } from "@/modules/reading/personal";

export const metadata: Metadata = { title: "Versículos salvos" };

export default async function SavedPage() {
  const user = await requirePageUser();
  const groups = await listSavedGrouped(user.id);
  return (
    <>
      <PageHead title="Versículos salvos" detail="Seus versículos e notas, agrupados por livro." back="/biblia" />
      {groups.length ? (
        <SavedList groups={groups} />
      ) : (
        <p className="empty">Abra um capítulo, selecione um versículo e toque em “Salvar” para guardá-lo aqui. A nota é opcional.</p>
      )}
    </>
  );
}
