import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { LinkButton, PageHead } from "@/components/ui/primitives";
import { longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { listMyAttendances, SLOT_LABEL } from "@/modules/ebd/service";

export const metadata: Metadata = { title: "Presença confirmada" };

export default async function ConfirmedPage() {
  const user = await requirePageUser();
  const last = (await listMyAttendances(user.id))[0];
  if (!last) {
    return (
      <>
        <PageHead title="Presença" detail="Você ainda não registrou presença." back="/ebd" />
        <p className="empty">Seu primeiro check-in aparece aqui depois que você confirmar a presença.</p>
      </>
    );
  }
  return (
    <>
      <PageHead title="Presença confirmada" detail="Seu check-in está na sua jornada." back="/ebd" />
      <section className="panel article">
        <span className="box-icon">
          <Icon name="check" />
        </span>
        <h2 className="space">{last.title}</h2>
        <p>
          {longDate(last.date)} · {SLOT_LABEL[last.slot]}
        </p>
        <p className="subtle">
          Confirmado às {new Date(last.checkedInAt).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}
        </p>
        <div className="actions">
          <LinkButton href="/jornada" icon="chart">
            Ver minha jornada
          </LinkButton>
          <LinkButton href="/ebd/historico" kind="secondary">
            Ver histórico
          </LinkButton>
        </div>
      </section>
    </>
  );
}
