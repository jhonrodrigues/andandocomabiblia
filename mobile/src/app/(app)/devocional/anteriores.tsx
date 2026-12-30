import { ApiScreen } from "@/components/Screen";
import { Empty, PageHead, Row, Stack } from "@/components/ui";
import { useApi } from "@/lib/api";
import { longDateWithWeekday } from "@/lib/dates";

export default function PastDevotionals() {
  return (
    <ApiScreen source={useApi<{ items: { date: string; title: string }[] }>("/api/daily/history")}>
      {({ items }) => (
        <>
          <PageHead title="Devocionais anteriores" detail="Reveja os devocionais dos outros dias." />
          {items.length ? <Stack>{items.map((d) => <Row key={d.date} icon="book" title={d.title} detail={longDateWithWeekday(d.date)} href={`/devocional/hoje?data=${d.date}`} />)}</Stack> : <Empty>Os devocionais aparecem aqui a partir do dia seguinte à publicação.</Empty>}
        </>
      )}
    </ApiScreen>
  );
}
