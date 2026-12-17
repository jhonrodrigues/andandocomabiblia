import { ApiScreen } from "@/components/Screen";
import { Empty, go, Label, PageHead, Panel, SLOT_TIME, Stack, T, type Slot } from "@/components/ui";
import { useApi } from "@/lib/api";
import { longDate } from "@/lib/dates";

export default function Notebook() {
  return (
    <ApiScreen source={useApi<{ notes: { lessonId: string; title: string; slot: Slot; date: string; body: string }[] }>("/api/ebd/notebook")}>
      {({ notes }) => (
        <>
          <PageHead title="Meu caderno" detail="Suas anotações das aulas da EBD. Só você vê." back="/ebd" />
          {notes.length ? <Stack>{notes.map((n) => (
            <Panel key={n.lessonId}>
              <Label>{`${longDate(n.date)} · ${SLOT_TIME[n.slot]}`}</Label>
              <T h size={21} accessibilityRole="link" onPress={() => go(`/ebd/aula/${n.lessonId}`)} style={{ marginTop: 19, marginBottom: 11, textDecorationLine: "underline" }}>{n.title}</T>
              <T>{n.body}</T>
            </Panel>
          ))}</Stack> : <Empty>Suas anotações aparecem aqui. Abra uma aula e escreva em “Minhas anotações”.</Empty>}
        </>
      )}
    </ApiScreen>
  );
}
