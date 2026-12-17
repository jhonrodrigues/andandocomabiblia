import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { fromDateOnly, longDate, monthTitle, toDateOnly } from "@/lib/dates";
import type { CalendarDay, CalendarItem } from "@/modules/content/service";

const KINDS = [
  { key: "VERSE", label: "Versículo", short: "VS" },
  { key: "VIDEO", label: "Vídeo", short: "VÍ" },
  { key: "DEVOTIONAL", label: "Devocional", short: "DV" },
  { key: "PRAYER", label: "Oração", short: "OR" },
] as const;

function state(item: CalendarItem | undefined) {
  if (!item) return "vazio";
  if (item.uploadStatus === "READY") return "enviado, ainda não selecionado";
  if (item.uploadStatus === "FAILED") return "falha no envio";
  if (item.uploadStatus === "UPLOADING") return "envio em andamento";
  if (item.uploadStatus === "QUEUED") return "aguardando conversão";
  if (item.uploadStatus === "PROCESSING") return "em conversão";
  if (item.scheduled && item.published) return "publicado e com alteração agendada";
  if (item.scheduled) return "agendado";
  if (item.draft && item.published) return "publicado e com rascunho";
  if (item.draft) return "rascunho";
  return "publicado";
}

export function ContentCalendar({ days, selected }: { days: CalendarDay[]; selected: string }) {
  const first = fromDateOnly(`${selected.slice(0, 7)}-01`);
  const offset = first.getUTCDay();
  const prev = new Date(first); prev.setUTCMonth(prev.getUTCMonth() - 1);
  const next = new Date(first); next.setUTCMonth(next.getUTCMonth() + 1);
  const active = days.find((d) => d.date === selected);
  const filled = days.filter((d) => Object.values(d.items).some((item) => item && item.uploadStatus !== "FAILED")).length;
  const linkTo = (date: string) => `/conteudo?data=${date}`;

  return (
    <section className="editorial-calendar panel" aria-labelledby="calendar-title">
      <div className="editorial-calendar-head">
        <div>
          <h2 id="calendar-title">Calendário de conteúdo</h2>
          <p className="subtle">Selecione uma data para organizar vídeo, versículo, devocional e oração.</p>
        </div>
        <span className="editorial-summary">{days.length - filled} dias sem conteúdo</span>
      </div>
      <div className="editorial-month">
        <Link href={linkTo(toDateOnly(prev))} className="editorial-month-arrow" aria-label="Mês anterior"><Icon name="back" /></Link>
        <h3>{monthTitle(selected)}</h3>
        <Link href={linkTo(toDateOnly(next))} className="editorial-month-arrow" aria-label="Próximo mês"><Icon name="arrow" /></Link>
      </div>
      <div className="editorial-weekdays" aria-hidden="true">{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => <span key={d}>{d}</span>)}</div>
      <div className="editorial-grid" aria-label={`Dias de ${monthTitle(selected)}`}>
        {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} aria-hidden="true" />)}
        {days.map((d) => (
          <Link key={d.date} href={`${linkTo(d.date)}#conteudo-do-dia`} className="editorial-day" aria-current={d.date === selected ? "date" : undefined}
            aria-label={`${longDate(d.date)}. ${KINDS.map((k) => `${k.label}: ${state(d.items[k.key])}`).join("; ")}`}>
            <span className="editorial-day-number">{Number(d.date.slice(-2))}</span>
            <span className="editorial-day-items" aria-hidden="true">
              {KINDS.map((k) => <span key={k.key} data-state={d.items[k.key]?.uploadStatus ? "upload" : d.items[k.key]?.scheduled ? "scheduled" : d.items[k.key]?.draft ? "draft" : d.items[k.key]?.published ? "published" : "empty"}>{k.short}</span>)}
            </span>
          </Link>
        ))}
      </div>
      <div className="editorial-legend" aria-label="Legenda do calendário">
        <span><i data-state="published" /> Publicado</span><span><i data-state="scheduled" /> Agendado</span><span><i data-state="draft" /> Rascunho</span><span><i data-state="upload" /> Vídeo enviado</span><span><i data-state="empty" /> Sem conteúdo</span>
        <span className="editorial-key">VÍ vídeo · VS versículo · DV devocional · OR oração</span>
      </div>
      <div className="editorial-selected" id="conteudo-do-dia">
        <div className="editorial-selected-head"><div><span className="label">DATA SELECIONADA</span><h3>{longDate(selected)}</h3></div><Link className="btn primary" href={`/conteudo/${selected}`}>Preparar este dia</Link></div>
        <div className="editorial-selected-list">
          {KINDS.map((k) => {
            const item = active?.items[k.key];
            return <Link key={k.key} href={`/conteudo/${selected}?etapa=${k.key}`} className="editorial-selected-item">
              <span><strong>{k.label}</strong><small>{item?.title || "Nenhum conteúdo cadastrado"}</small></span>
              <span className={`editorial-state ${item ? "has-content" : ""}`}>{state(item)}</span>
              <Icon name="next" />
            </Link>;
          })}
        </div>
      </div>
    </section>
  );
}
