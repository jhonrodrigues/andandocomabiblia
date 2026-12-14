import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonContent } from "@/components/ebd/LessonContent";
import { ChallengeToggle } from "@/components/ui/ChallengeToggle";
import { Icon } from "@/components/ui/Icon";
import { LessonNote } from "@/components/ui/LessonNote";
import { LessonRating } from "@/components/ui/LessonRating";
import { PageHead } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { longDate, weekdayShort } from "@/lib/dates";
import { HttpError } from "@/lib/http";
import { requirePageUser } from "@/modules/accounts/guards";
import { SLOT_TIME } from "@/modules/ebd/labels";
import { getPublishedLesson } from "@/modules/ebd/lessons";
import { myRating } from "@/modules/ebd/ratings";
import { challengeDone, myNote, weekReadings } from "@/modules/ebd/study";

export const metadata: Metadata = { title: "Aula da EBD" };

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(`/ebd/aula/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const lesson = await getPublishedLesson(id).catch((e) => {
    if (e instanceof HttpError && e.status === 404) return null;
    throw e;
  });
  if (!lesson) notFound();
  const [rating, note, week, done] = await Promise.all([
    myRating(user.id, lesson.id),
    myNote(user.id, lesson.id),
    weekReadings(user.id, lesson.date, campaignToday()),
    lesson.challenge ? challengeDone(user.id, lesson.id) : Promise.resolve(false),
  ]);
  const weekDone = week.filter((d) => d.total && d.done === d.total).length;
  return (
    <>
      <PageHead title={lesson.title} detail={`${longDate(lesson.date)} · ${SLOT_TIME[lesson.slot]}${lesson.teacher ? ` · ${lesson.teacher.name}` : ""}`} back="/ebd" />
      <LessonContent lesson={lesson} materialBase="/api/ebd/materials" readerLinks />
      {lesson.challenge ? <ChallengeToggle lessonId={lesson.id} done={done} /> : null}
      {week.length ? (
        <section className="panel space">
          <h2 className="heading">Leituras da semana</h2>
          <p className="subtle">
            {weekDone} de {week.length} {week.length === 1 ? "dia concluído" : "dias concluídos"} no plano. Chegue à aula com a leitura em dia.
          </p>
          <div className="stack space">
            {week.map((d) => (
              <Link key={d.date} className="row" href={`/leitura/${d.date}`}>
                <span className="box-icon">
                  <Icon name={d.total && d.done === d.total ? "check" : "book"} />
                </span>
                <span>
                  <strong>
                    {weekdayShort(d.date)} · {d.references.join(", ")}
                  </strong>
                  <small>{d.total && d.done === d.total ? "Concluído" : `${d.done} de ${d.total} capítulos`}</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      <LessonNote lessonId={lesson.id} initial={note?.body ?? ""} />
      {rating.canRate ? <LessonRating lessonId={lesson.id} initial={rating.mine} /> : null}
    </>
  );
}
