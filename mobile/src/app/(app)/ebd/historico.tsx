import { ApiScreen } from "@/components/Screen";
import { AttendanceHistory, PageHead, Panel } from "@/components/ui";
import { useApi } from "@/lib/api";
import type { Ebd } from "@/lib/types";

export default function History() {
  return <ApiScreen source={useApi<Ebd>("/api/ebd")}>{(d) => <><PageHead title="Histórico da EBD" detail="Confira os encontros em que você registrou presença." back="/ebd" /><Panel><AttendanceHistory rows={d.attendances} /></Panel></>}</ApiScreen>;
}
