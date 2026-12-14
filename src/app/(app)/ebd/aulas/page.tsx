import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { PageHead } from "@/components/ui/primitives";
import { longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { listPublishedLessons } from "@/modules/ebd/lessons";
import { SLOT_TIME } from "@/modules/ebd/labels";

export const metadata: Metadata = { title: "Aulas da EBD" };

export default async function LessonsArchive({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await requirePageUser("/ebd/aulas");
  const { rows, pagination } = await listPublishedLessons((await searchParams).pagina);
  return (
    <>
      <PageHead title="Aulas da EBD" detail="Reveja o material das aulas, inclusive das que você não pôde ir." back="/ebd" />
      {rows.length ? (
        <div className="stack">
          {rows.map((l) => (
            <Link key={l.id} className="row" href={`/ebd/aula/${l.id}`}>
              <span className="box-icon">
                <Icon name="book" />
              </span>
              <span>
                <strong>{l.title}</strong>
                <small>
                  {longDate(l.date)} · {SLOT_TIME[l.slot]}
                  {l.teacher ? ` · ${l.teacher}` : ""}
                  {l.baseText ? ` · ${l.baseText}` : ""}
                </small>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="empty">As aulas aparecem aqui assim que forem publicadas.</p>
      )}
      {pagination.pages > 1 ? (
        <nav className="actions" aria-label="Paginação das aulas">
          {pagination.page > 1 ? <Link className="btn secondary" href={`/ebd/aulas?pagina=${pagination.page - 1}`}>Mais recentes</Link> : null}
          {pagination.page < pagination.pages ? <Link className="btn secondary" href={`/ebd/aulas?pagina=${pagination.page + 1}`}>Mais antigas</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
