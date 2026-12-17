import { ApiScreen } from "@/components/Screen";
import { PageHead, Panel, Subtle, T, Unavailable } from "@/components/ui";
import { useApi } from "@/lib/api";
import { longDateWithWeekday } from "@/lib/dates";
import type { Daily } from "@/lib/types";

export default function Devotional() {
  return (
    <ApiScreen source={useApi<Daily>("/api/daily")}>
      {({ date, devotional: d }) => d ? (
        <>
          <PageHead title="Devocional do dia" detail={longDateWithWeekday(date)} />
          <Panel>
            <T h size={25} style={{ marginBottom: 12 }}>{d.title}</T>
            {d.author ? <Subtle style={{ marginBottom: 13 }}>Por {d.author}</Subtle> : null}
            {d.body.split(/\n{2,}/).map((p, i) => <T key={i} style={{ marginTop: i ? 13 : 0 }}>{p}</T>)}
          </Panel>
        </>
      ) : <Unavailable title="Devocional do dia" detail={longDateWithWeekday(date)} what="O devocional de hoje ainda não foi publicado" note="Assim que a equipe publicar, a reflexão aparece aqui." />}
    </ApiScreen>
  );
}
