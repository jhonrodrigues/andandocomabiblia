import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { PageHead } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { requirePageUser } from "@/modules/accounts/guards";
import { countMyAttendances } from "@/modules/ebd/service";
import { getMemberProgress } from "@/modules/reading/progress";

export const metadata: Metadata = { title: "Conquistas" };

export default async function AchievementsPage() {
  const user = await requirePageUser();
  const [progress, presences] = await Promise.all([getMemberProgress(user.id, campaignToday()), countMyAttendances(user.id)]);
  const s = progress?.stats;
  const items = [
    { title: "Primeiros passos", detail: "Conclua a leitura de um dia", ok: (s?.daysComplete ?? 0) >= 1 },
    { title: "Sete dias na Palavra", detail: "Complete sete dias seguidos", ok: (s?.bestStreak ?? 0) >= 7 },
    { title: "Primeira presença", detail: "Faça seu primeiro check-in na EBD", ok: presences >= 1 },
  ];
  return (
    <>
      <PageHead title="Conquistas" detail="Celebre cada passo da sua caminhada." back="/jornada" />
      <section className="panel">
        {items.map((i) => (
          <div className="list-line" key={i.title}>
            <span className="box-icon">
              <Icon name="award" />
            </span>
            <span>
              <b>{i.title}</b>
              <small>{i.detail}</small>
            </span>
            <span className="badge">{i.ok ? "Conquistada" : "Em andamento"}</span>
          </div>
        ))}
      </section>
    </>
  );
}
