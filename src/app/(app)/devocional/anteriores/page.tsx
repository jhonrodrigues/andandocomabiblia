import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { PageHead } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { longDateWithWeekday } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { listPastDays } from "@/modules/content/service";

export const metadata: Metadata = { title: "Devocionais anteriores" };

export default async function PastDevotionalsPage() {
  await requirePageUser();
  const items = await listPastDays(campaignToday());
  return (
    <>
      <PageHead title="Devocionais anteriores" detail="Reveja os devocionais dos outros dias." back="/" />
      {items.length ? (
        <div className="stack">
          {items.map((d) => (
            <Link key={d.date} className="row" href={`/devocional/hoje?data=${d.date}`}>
              <span className="box-icon">
                <Icon name="book" />
              </span>
              <span>
                <strong>{d.title}</strong>
                <small>{longDateWithWeekday(d.date)}</small>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="empty">Os devocionais aparecem aqui a partir do dia seguinte à publicação.</p>
      )}
    </>
  );
}
