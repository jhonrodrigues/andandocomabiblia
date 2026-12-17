import { useState } from "react";
import { ApiScreen } from "@/components/Screen";
import { Actions, Btn, Empty, PageHead, Row, SLOT_TIME, Stack, type Slot } from "@/components/ui";
import { useApi } from "@/lib/api";
import { longDate } from "@/lib/dates";

export default function Lessons() {
  const [page, setPage] = useState(1);
  return (
    <ApiScreen source={useApi<{ rows: { id: string; date: string; slot: Slot; title: string; teacher: string | null; baseText: string | null }[]; page: number; pages: number }>(`/api/ebd/lessons?pagina=${page}`)}>
      {(d) => (
        <>
          <PageHead title="Aulas da EBD" detail="Reveja o material das aulas, inclusive das que você não pôde ir." back="/ebd" />
          {d.rows.length ? <Stack>{d.rows.map((l) => <Row key={l.id} icon="book" title={l.title} href={`/ebd/aula/${l.id}`} detail={[longDate(l.date), SLOT_TIME[l.slot], l.teacher, l.baseText].filter(Boolean).join(" · ")} />)}</Stack> : <Empty>As aulas aparecem aqui assim que forem publicadas.</Empty>}
          {d.pages > 1 ? <Actions>{d.page > 1 ? <Btn kind="secondary" onPress={() => setPage(d.page - 1)}>Mais recentes</Btn> : null}{d.page < d.pages ? <Btn kind="secondary" onPress={() => setPage(d.page + 1)}>Mais antigas</Btn> : null}</Actions> : null}
        </>
      )}
    </ApiScreen>
  );
}
