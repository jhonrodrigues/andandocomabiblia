import type { Metadata } from "next";
import Link from "next/link";
import { AdminHead } from "@/components/admin/AdminHead";
import { longDateWithWeekday } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { DAY_STATUS_LABEL, KIND_LABEL } from "@/modules/content/labels";
import { listMyDays } from "@/modules/content/pastors";

export const metadata: Metadata = { title: "Meus dias" };

function Rows({ rows, empty }: { rows: Awaited<ReturnType<typeof listMyDays>>["next"]; empty: string }) {
  if (!rows.length) return <p className="empty">{empty}</p>;
  return (
    <ul className="admin-list">
      {rows.map((d) => (
        <li key={d.date}>
          <div>
            <b>{longDateWithWeekday(d.date)}</b>
            <small>{DAY_STATUS_LABEL[d.status]}{d.status === "DRAFT" && d.reviewNote ? " · ajustes pedidos" : ""}</small>
            <small>{d.kinds.length ? `Preenchido: ${d.kinds.map((k) => KIND_LABEL[k]).join(", ")}` : "Nada preenchido"}</small>
          </div>
          <Link className="btn secondary" href={`/meus-dias/${d.date}`} aria-label={`Abrir ${longDateWithWeekday(d.date)}`}>Abrir</Link>
        </li>
      ))}
    </ul>
  );
}

export default async function MyDays() {
  const user = await requirePageCapability("content:write");
  const { next, past } = await listMyDays(user);
  return (
    <>
      <AdminHead user={user} section="pastor-days" title="Meus dias" detail="Prepare o devocional, o vídeo, o versículo e a oração das suas datas." />
      <section className="panel space" aria-labelledby="dias-proximos">
        <h2 className="heading" id="dias-proximos">Próximos dias</h2>
        <Rows rows={next} empty="Nenhuma data atribuída a você ainda." />
      </section>
      {past.length ? (
        <section className="panel space" aria-labelledby="dias-anteriores">
          <h2 className="heading" id="dias-anteriores">Dias anteriores</h2>
          <Rows rows={past} empty="" />
        </section>
      ) : null}
    </>
  );
}
