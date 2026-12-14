import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminHead } from "@/components/admin/AdminHead";
import { LessonEditor } from "@/components/admin/LessonEditor";
import { LessonContent } from "@/components/ebd/LessonContent";
import { LessonSchedule } from "@/components/admin/LessonSchedule";
import { HttpError } from "@/lib/http";
import { longDate, todayInCampaignTz } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { getLessonForPortal, listTeachers } from "@/modules/ebd/lessons";
import { LESSON_STATUS_LABEL, SLOT_TIME } from "@/modules/ebd/labels";
import { ACCEPTED_EXTENSIONS } from "@/modules/ebd/materials";

export const metadata: Metadata = { title: "Aula da EBD" };

const time = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

export default async function AdminLesson({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageCapability("ebd:lessons");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const view = await getLessonForPortal(user, id).catch((e) => {
    if (e instanceof HttpError && e.status === 404) return null;
    throw e;
  });
  if (!view) notFound();
  const { lesson, access, attendance } = view;
  const editSchedule = access.canSchedule && lesson.status === "DRAFT" && lesson.date >= todayInCampaignTz();
  const teachers = editSchedule ? await listTeachers() : [];
  return (
    <>
      <AdminHead
        user={user}
        section="lessons"
        title={lesson.title}
        detail={`${longDate(lesson.date)} · ${SLOT_TIME[lesson.slot]} · ${lesson.teacher?.name ?? "Sem professor"} · ${LESSON_STATUS_LABEL[lesson.status]}`}
      />
      <LessonEditor
        accept={ACCEPTED_EXTENSIONS}
        access={access}
        lesson={{
          id: lesson.id,
          status: lesson.status,
          title: lesson.title,
          baseText: lesson.baseText,
          summary: lesson.summary,
          questions: lesson.questions,
          keyVerses: lesson.keyVerses,
          challenge: lesson.challenge,
          memoryVerse: lesson.memoryVerse,
          reviewNote: lesson.reviewNote,
          publishAt: lesson.status === "PUBLISHED" && lesson.publishedAt && lesson.publishedAt > new Date() ? lesson.publishedAt.toISOString() : null,
          materials: lesson.materials.map((m) => ({ id: m.id, kind: m.kind, label: m.label, url: m.url, fileName: m.fileName })),
        }}
      />
      {access.canReview || access.isTeacher ? (
        <section className="space" aria-labelledby="previa-aluno">
          <h2 className="heading" id="previa-aluno">
            Prévia para o aluno
          </h2>
          <LessonContent lesson={lesson} materialBase="/api/admin/ebd/materials" readerLinks={false} />
        </section>
      ) : null}
      {editSchedule ? (
        <section className="panel space">
          <h2 className="heading">Escala</h2>
          <LessonSchedule lessonId={lesson.id} teachers={teachers} initial={{ date: lesson.date, slot: lesson.slot, teacherId: lesson.teacherId ?? "", title: lesson.title }} />
        </section>
      ) : null}
      {attendance ? (
        <section className="panel space">
          <h2 className="heading">Presença da turma ({attendance.length})</h2>
          {attendance.length ? (
            <ul className="admin-list">
              {attendance.map((a) => (
                <li key={a.id}>
                  <span>{a.name}</span>
                  <small>{time(a.checkedInAt)}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">As presenças aparecem aqui depois do check-in pelo QR.</p>
          )}
        </section>
      ) : null}
    </>
  );
}
