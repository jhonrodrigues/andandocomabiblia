import { useIsFocused, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { Screen } from "@/components/Screen";
import { Pending, Unavailable } from "@/components/ui";
import { VideoStage } from "@/components/VideoStage";
import { useApi } from "@/lib/api";
import { longDateWithWeekday } from "@/lib/dates";
import type { Daily } from "@/lib/types";

export default function Video() {
  const { data: date } = useLocalSearchParams<{ data?: string }>();
  const focused = useIsFocused();
  const { data, error, reload } = useApi<Daily>(`/api/daily${date ? `?date=${encodeURIComponent(date)}` : ""}`);
  if (!data) return <Screen refresh={reload}><Pending error={error} retry={() => void reload()} /></Screen>;
  if (!data.video) return <Screen refresh={reload}><Unavailable title="Vídeo do dia" detail={longDateWithWeekday(data.date)} what="O vídeo de hoje ainda não foi publicado" note="Assim que a equipe publicar, o vídeo aparece aqui com player incorporado." /></Screen>;
  return <View style={{ flex: 1 }}>{focused ? <StatusBar style="light" /> : null}<VideoStage key={data.date} video={data.video} date={data.date} /></View>;
}
