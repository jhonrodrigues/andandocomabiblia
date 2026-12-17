import type { Metadata } from "next";
import { PageHead, Unavailable } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { longDateWithWeekday } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { getPublished } from "@/modules/content/service";

export const metadata: Metadata = { title: "Devocional do dia" };

export default async function DevotionalPage() {
  await requirePageUser();
  const today = campaignToday();
  const d = await getPublished(today, "DEVOTIONAL");
  if (!d) {
    return <Unavailable title="Devocional do dia" detail={longDateWithWeekday(today)} what="O devocional de hoje ainda não foi publicado" note="Assim que a equipe publicar, a reflexão aparece aqui." />;
  }
  return (
    <>
      <PageHead title="Devocional do dia" detail={longDateWithWeekday(today)} back="/" />
      <article className="panel article">
        <h2>{d.title}</h2>
        {d.author ? <p className="subtle">Por {d.author}</p> : null}
        {d.body.split(/\n{2,}/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </article>
    </>
  );
}
