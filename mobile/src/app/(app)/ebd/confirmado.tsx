import { LessonRating } from "@/components/LessonRating";
import { ApiScreen } from "@/components/Screen";
import { Actions, BoxIcon, Btn, Empty, PageHead, Panel, SLOT_TIME, Subtle, T, type Attendance } from "@/components/ui";
import { useApi } from "@/lib/api";
import { brasiliaTime, longDate } from "@/lib/dates";
import type { Rating } from "@/lib/types";

export default function Confirmed() {
  const source = useApi<{ last: Attendance | null; lesson: { id: string } | null; rating: Rating | null }>("/api/ebd/confirmed");
  return (
    <ApiScreen source={source}>
      {({ last, lesson, rating }) => last ? (
        <>
          <PageHead title="Presença confirmada" detail="Seu check-in está na sua jornada." back="/ebd" />
          <Panel>
            <BoxIcon name="check" />
            <T h size={25} style={{ marginTop: 19, marginBottom: 12 }}>{last.title}</T>
            <T>{longDate(last.date)} · {SLOT_TIME[last.slot]}</T>
            <Subtle style={{ marginTop: 13 }}>Confirmado às {brasiliaTime(last.checkedInAt)}</Subtle>
            <Actions>
              {lesson ? <Btn icon="book" href={`/ebd/aula/${lesson.id}`}>Abrir a aula</Btn> : null}
              <Btn icon="chart" kind={lesson ? "secondary" : "primary"} href="/jornada">Ver minha jornada</Btn>
              <Btn kind="secondary" href="/ebd/historico">Ver histórico</Btn>
            </Actions>
          </Panel>
          {lesson && rating?.canRate ? <LessonRating lessonId={lesson.id} initial={rating.mine} reload={source.reload} /> : null}
        </>
      ) : <><PageHead title="Presença" detail="Você ainda não registrou presença." back="/ebd" /><Empty>Seu primeiro check-in aparece aqui depois que você confirmar a presença.</Empty></>}
    </ApiScreen>
  );
}
