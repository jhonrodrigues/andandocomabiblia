import type { Metadata } from "next";
import { CheckinConfirm } from "@/components/ui/CheckinConfirm";
import { LinkButton, PageHead } from "@/components/ui/primitives";
import { longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { db } from "@/lib/db";
import { lookupToken, SLOT_LABEL } from "@/modules/ebd/service";
import { ebdCheckinStatus } from "@/modules/ebd/checkin-settings";

export const metadata: Metadata = { title: "Check-in da EBD" };

export default async function PresencePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Sem sessão, o login devolve o membro a este mesmo link (parâmetro next).
  const user = await requirePageUser(`/ebd/presenca/${token}`);
  const [found, checkin] = await Promise.all([lookupToken(token), ebdCheckinStatus()]);
  const existing = found.status === "unknown" ? null : await db.ebdAttendance.findUnique({ where: { userId_meetingId: { userId: user.id, meetingId: found.session.meetingId } }, include: { session: true } });

  return (
    <>
      <PageHead title="Check-in da EBD" detail="Confirme sua presença no horário indicado." back="/ebd" />
      <section className="panel article">
        {found.status === "unknown" ? (
          <p className="status error" role="alert">
            QR não reconhecido. Aponte a câmera para o QR atual exibido na aula.
          </p>
        ) : (
          <>
            <h2 className="heading">{found.session.title}</h2>
            <p>
              {longDate(found.session.date)} · {SLOT_LABEL[found.session.slot]}
            </p>
            {existing ? (
              <>
                <p className="status" role="status">
                  Sua presença neste encontro já está registrada ({SLOT_LABEL[existing.session.slot]}).
                </p>
                <div className="actions">
                  <LinkButton href="/ebd/historico" kind="secondary">
                    Ver histórico
                  </LinkButton>
                </div>
              </>
            ) : !checkin.enabled ? <p className="status">{checkin.message}</p> : found.status === "ok" ? (
              <CheckinConfirm token={token} />
            ) : (
              <p className="status error" role="alert">
                {found.status === "expired" ? "Este QR expirou." : "Este QR foi encerrado ou renovado."} Peça à equipe o QR atual exibido na aula.
              </p>
            )}
          </>
        )}
      </section>
    </>
  );
}
