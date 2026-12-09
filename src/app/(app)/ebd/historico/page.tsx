import type { Metadata } from "next";
import { AttendanceHistory } from "@/components/ui/AttendanceHistory";
import { PageHead } from "@/components/ui/primitives";
import { requirePageUser } from "@/modules/accounts/guards";
import { listMyAttendances } from "@/modules/ebd/service";

export const metadata: Metadata = { title: "Histórico da EBD" };

export default async function HistoryPage() {
  const user = await requirePageUser();
  return (
    <>
      <PageHead title="Histórico da EBD" detail="Confira os encontros em que você registrou presença." back="/ebd" />
      <section className="panel">
        <AttendanceHistory rows={await listMyAttendances(user.id)} />
      </section>
    </>
  );
}
