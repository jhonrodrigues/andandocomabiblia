import Link from "next/link";
import type { Metadata } from "next";
import { PageHead } from "@/components/ui/primitives";
import { longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { SLOT_TIME } from "@/modules/ebd/labels";
import { myNotebook } from "@/modules/ebd/study";

export const metadata: Metadata = { title: "Meu caderno da EBD" };

export default async function Notebook() {
  const user = await requirePageUser("/ebd/caderno");
  const notes = await myNotebook(user.id);
  return (
    <>
      <PageHead title="Meu caderno" detail="Suas anotações das aulas da EBD. Só você vê." back="/ebd" />
      {notes.length ? (
        <div className="stack">
          {notes.map((n) => (
            <article key={n.lessonId} className="panel">
              <span className="label">
                {longDate(n.date)} · {SLOT_TIME[n.slot]}
              </span>
              <h2 className="heading space">
                <Link href={`/ebd/aula/${n.lessonId}`}>{n.title}</Link>
              </h2>
              <p style={{ whiteSpace: "pre-line" }}>{n.body}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty">Suas anotações aparecem aqui. Abra uma aula e escreva em “Minhas anotações”.</p>
      )}
    </>
  );
}
