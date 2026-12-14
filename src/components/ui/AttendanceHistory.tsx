import { Icon } from "@/components/ui/Icon";
import { longDate } from "@/lib/dates";
import { SLOT_LABEL, type AttendanceDTO } from "@/modules/ebd/service";

export function AttendanceHistory({ rows }: { rows: Omit<AttendanceDTO, "meetingId">[] }) {
  if (!rows.length) return <p className="empty">Seu primeiro check-in aparece aqui depois que você confirmar a presença.</p>;
  return (
    <div>
      {rows.map((r) => (
        <div className="list-line" key={r.id}>
          <span className="box-icon">
            <Icon name="check" />
          </span>
          <span>
            <b>{r.title}</b>
            <small>
              {longDate(r.date)} · {SLOT_LABEL[r.slot]} · confirmado às{" "}
              {new Date(r.checkedInAt).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}
            </small>
          </span>
          <span className="badge">Confirmado</span>
        </div>
      ))}
    </div>
  );
}
