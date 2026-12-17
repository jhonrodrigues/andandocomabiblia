import { View } from "react-native";
import { Screen } from "@/components/Screen";
import { AttendanceHistory, BoxIcon, PageHead, Panel, Pending, ProgressCard, Row, T } from "@/components/ui";
import { useApi } from "@/lib/api";
import type { Plan } from "@/lib/reading";
import { colors } from "@/lib/theme";
import type { Ebd } from "@/lib/types";

export default function Journey() {
  const planApi = useApi<Plan>("/api/plan");
  const ebdApi = useApi<Ebd>("/api/ebd");
  const reload = () => Promise.all([planApi.reload(), ebdApi.reload()]);
  if (!planApi.data || !ebdApi.data) return <Screen refresh={reload}><Pending error={planApi.error ?? ebdApi.error} retry={() => void reload()} /></Screen>;
  const { stats, durationDays } = planApi.data;
  const { attendances } = ebdApi.data;
  return (
    <Screen refresh={reload}>
      <PageHead title="Minha jornada" detail="Acompanhe sua leitura e sua participação na EBD." back={null} />
      <View style={{ flexDirection: "row", gap: 9 }}>
        {([["book", stats.chaptersRead, "Capítulos lidos"], ["flame", stats.streak, "Dias seguidos"], ["check", attendances.length, "Check-ins da EBD"]] as const).map(([icon, value, label]) => (
          <Panel key={label} style={{ flex: 1, padding: 14 }}>
            <BoxIcon name={icon} />
            <T h size={25} accessibilityRole="text" style={{ marginTop: 9, marginBottom: 4 }}>{value}</T>
            <T size={12} color={colors.slate}>{label}</T>
          </Panel>
        ))}
      </View>
      <View style={{ marginTop: 19 }}><ProgressCard days={stats.daysComplete} total={durationDays} /></View>
      <Panel style={{ marginTop: 19 }}><T h size={21} style={{ marginBottom: 11 }}>Check-ins feitos</T><AttendanceHistory rows={attendances} /></Panel>
      <View style={{ marginTop: 19 }}><Row chevron icon="award" title="Conquistas" detail="Marcos da sua caminhada" href="/conquistas" /></View>
    </Screen>
  );
}
