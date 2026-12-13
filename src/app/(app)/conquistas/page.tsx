import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { PageHead } from "@/components/ui/primitives";
import { db } from "@/lib/db";
import { requirePageUser } from "@/modules/accounts/guards";
import { TRACKS } from "@/modules/medals/catalog";
import { syncMedals } from "@/modules/medals/service";

export const metadata: Metadata = { title: "Conquistas" };

export default async function AchievementsPage() {
  const user = await requirePageUser();
  // Registra também o que foi feito antes de as medalhas existirem (sem aviso).
  const { counts } = await syncMedals(user.id);
  const earned = new Set((await db.userMedal.findMany({ where: { userId: user.id }, select: { key: true } })).map((m) => m.key));
  return (
    <>
      <PageHead title="Conquistas" detail={earned.size === 1 ? "1 medalha conquistada." : `${earned.size} medalhas conquistadas.`} back="/jornada" />
      {TRACKS.map((t) => (
        <section className="panel space" key={t.track}>
          <h2 className="heading">{t.title}</h2>
          <p className="subtle">{t.hint}</p>
          {t.medals.map(([goal, name]) => {
            const ok = earned.has(`${t.track}-${goal}`);
            return (
              <div className="list-line" key={goal}>
                <span className="box-icon">
                  <Icon name="award" />
                </span>
                <span>
                  <b>{name}</b>
                  <small>{ok ? "Conquistada" : `${Math.min(counts[t.track], goal)} de ${goal}`}</small>
                </span>
                {ok ? <span className="badge">🏅</span> : null}
              </div>
            );
          })}
        </section>
      ))}
    </>
  );
}
