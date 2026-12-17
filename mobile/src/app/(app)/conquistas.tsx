import { ApiScreen } from "@/components/Screen";
import { Badge, ListLine, PageHead, Panel, Subtle, T } from "@/components/ui";
import { useApi } from "@/lib/api";

interface Medals { tracks: { track: string; title: string; hint: string; medals: [goal: number, name: string][] }[]; counts: Record<string, number>; earned: string[] }

export default function Achievements() {
  return (
    <ApiScreen source={useApi<Medals>("/api/medals")}>
      {({ tracks, counts, earned }) => (
        <>
          <PageHead title="Conquistas" detail={earned.length === 1 ? "1 medalha conquistada." : `${earned.length} medalhas conquistadas.`} back="/jornada" />
          {tracks.map((t, n) => (
            <Panel key={t.track} style={{ marginTop: n ? 19 : 0 }}>
              <T h size={21} style={{ marginBottom: 11 }}>{t.title}</T>
              <Subtle>{t.hint}</Subtle>
              {t.medals.map(([goal, name], i) => {
                const ok = earned.includes(`${t.track}-${goal}`);
                return <ListLine key={goal} last={i === t.medals.length - 1} icon="award" title={name} detail={ok ? "Conquistada" : `${Math.min(counts[t.track], goal)} de ${goal}`} right={ok ? <Badge>🏅</Badge> : null} />;
              })}
            </Panel>
          ))}
        </>
      )}
    </ApiScreen>
  );
}
