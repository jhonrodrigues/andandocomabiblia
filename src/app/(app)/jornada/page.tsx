import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { PageHead, ProgressCard, Tile } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { requirePageUser } from "@/modules/accounts/guards";
import { getMemberProgress } from "@/modules/reading/progress";

export const metadata: Metadata = { title: "Minha jornada" };

export default async function JourneyPage() {
  const user = await requirePageUser();
  const progress = await getMemberProgress(user.id, campaignToday());
  const stats = progress?.stats ?? { chaptersRead: 0, streak: 0, daysComplete: 0 };
  return (
    <>
      <PageHead title="Minha jornada" detail="Acompanhe sua leitura e sua participação na EBD." back={null} />
      <div className="stats">
        {[
          { icon: "book" as const, value: String(stats.chaptersRead), label: "Capítulos lidos" },
          { icon: "flame" as const, value: String(stats.streak), label: "Dias seguidos" },
          { icon: "check" as const, value: "—", label: "Check-ins da EBD" },
        ].map((s) => (
          <div className="stat" key={s.label}>
            <span className="box-icon">
              <Icon name={s.icon} />
            </span>
            <strong>{s.value}</strong>
            <span className="subtle">{s.label}</span>
          </div>
        ))}
      </div>
      <div className="space">
        <ProgressCard days={stats.daysComplete} total={progress?.plan.durationDays ?? 365} />
      </div>
      <section className="panel space">
        <h2 className="heading">Check-ins feitos</h2>
        <p className="empty">O check-in da EBD por QR ainda não está disponível. Seus check-ins aparecerão aqui.</p>
      </section>
      <div className="space">
        <Tile href="/conquistas" title="Conquistas" detail="Marcos da sua caminhada" icon="award" variant="row" soon />
      </div>
    </>
  );
}
