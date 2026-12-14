import { Icon } from "@/components/ui/Icon";
import { LinkButton } from "@/components/ui/primitives";
import { verseHref } from "@/modules/ebd/lessons";

export interface LessonContentData {
  baseText: string | null;
  summary: string | null;
  questions: string[];
  keyVerses: string[];
  challenge: string | null;
  memoryVerse: string | null;
  materials: { id: string; kind: "FILE" | "LINK"; label: string; url: string | null; fileName: string | null }[];
}

/**
 * Conteúdo da aula como o aluno vê. Usado no app e na prévia do portal (onde os links do leitor não existem,
 * por isso `readerLinks` desliga). `materialBase` aponta para a rota de download da superfície.
 */
export function LessonContent({ lesson, materialBase, readerLinks }: { lesson: LessonContentData; materialBase: string; readerLinks: boolean }) {
  const href = (ref: string) => (readerLinks ? verseHref(ref) : null);
  const base = lesson.baseText ? href(lesson.baseText) : null;
  return (
    <>
      <article className="panel article">
        {lesson.baseText ? (
          <>
            <span className="label">Texto-base</span>
            <h2>{lesson.baseText}</h2>
            {base ? (
              <div className="actions">
                <LinkButton href={base} icon="book" kind="secondary">
                  Ler na Bíblia
                </LinkButton>
              </div>
            ) : null}
          </>
        ) : null}
        {lesson.keyVerses.length ? (
          <section className="space">
            <h2 className="heading">Versículos-chave</h2>
            <ul>
              {lesson.keyVerses.map((v, i) => {
                const link = href(v);
                return <li key={i}>{link ? <a href={link}>{v}</a> : v}</li>;
              })}
            </ul>
          </section>
        ) : null}
        {lesson.summary ? (
          <section className="space">
            <h2 className="heading">Esboço</h2>
            {lesson.summary.split(/\n{2,}/).map((p, i) => (
              <p key={i} style={{ whiteSpace: "pre-line" }}>
                {p}
              </p>
            ))}
          </section>
        ) : null}
        {lesson.questions.length ? (
          <section className="space">
            <h2 className="heading">Para refletir e conversar</h2>
            <ol>
              {lesson.questions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </section>
        ) : null}
      </article>
      {lesson.challenge || lesson.memoryVerse ? (
        <section className="panel space verse-mini">
          <h2 className="heading">Para a semana</h2>
          {lesson.memoryVerse ? (
            <>
              <span className="label">Versículo para memorizar</span>
              <blockquote style={{ margin: "6px 0 14px" }}>{lesson.memoryVerse}</blockquote>
            </>
          ) : null}
          {lesson.challenge ? (
            <>
              <span className="label">Desafio prático</span>
              <p style={{ whiteSpace: "pre-line" }}>{lesson.challenge}</p>
            </>
          ) : null}
        </section>
      ) : null}
      {lesson.materials.length ? (
        <section className="panel space">
          <h2 className="heading">Materiais</h2>
          <div className="stack">
            {lesson.materials.map((m) => (
              <a key={m.id} className="row" href={m.kind === "FILE" ? `${materialBase}/${m.id}` : m.url!} target="_blank" rel="noopener noreferrer">
                <span className="box-icon">
                  <Icon name={m.kind === "FILE" ? "save" : "share"} />
                </span>
                <span>
                  <strong>{m.label}</strong>
                  <small>{m.kind === "FILE" ? m.fileName : new URL(m.url!).host}</small>
                </span>
              </a>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
