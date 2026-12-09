import QRCode from "qrcode";
import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { QrPanel } from "@/components/admin/QrPanel";
import { longDate } from "@/lib/dates";
import { appOrigin } from "@/lib/origin";
import { requirePageCapability } from "@/modules/accounts/guards";
import { getSessionForOperator, SLOT_LABEL } from "@/modules/ebd/service";
import { HttpError } from "@/lib/http";
import { notFound, redirect } from "next/navigation";

export const metadata: Metadata = { title: "QR da aula" };

export default async function AdminQr({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageCapability("ebd:manage");
  const { id } = await params;
  const s = await getSessionForOperator(user, id).catch((e) => {
    if (e instanceof HttpError && e.status === 403) redirect("/admin/ebd");
    if (e instanceof HttpError && e.status === 404) return null;
    throw e;
  });
  if (!s) notFound();
  const url = `${await appOrigin()}/ebd/presenca/${s.token}`;
  // Área de silêncio de 4 módulos e fundo branco para leitura no telão.
  const svg = await QRCode.toString(url, { type: "svg", margin: 4, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
  return (
    <>
      <AdminHead user={user} section="ebd" title="QR Code da aula" detail="Exiba o código durante o encontro." />
      <QrPanel
        id={s.id}
        title={s.title}
        dateLabel={longDate(s.date)}
        slotLabel={SLOT_LABEL[s.slot]}
        svg={svg}
        expiresAt={s.expiresAt}
        state={s.state}
        attendances={s.slotAttendances}
        url={url}
      />
    </>
  );
}
