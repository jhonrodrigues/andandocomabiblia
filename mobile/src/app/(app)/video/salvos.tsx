import { View } from "react-native";
import { ApiScreen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Actions, Btn, Chip, Empty, FormError, go, PageHead, Panel, Stack, Subtle, T } from "@/components/ui";
import { api, useAction, useApi } from "@/lib/api";
import { longDateWithWeekday } from "@/lib/dates";

export default function SavedVideos() {
  const source = useApi<{ items: { id: string; date: string; title: string }[] }>("/api/video-social/save");
  const toast = useToast();
  const { busy, error, run } = useAction();
  const remove = (date: string) => run(async () => {
    await api("/api/video-social/save", "PUT", { date, saved: false });
    toast("Removido dos vídeos salvos.");
    await source.reload();
  });
  return (
    <ApiScreen source={source}>
      {({ items }) => (
        <>
          <PageHead title="Vídeos salvos" detail="Vídeos do dia que você guardou para rever." back="/perfil" />
          <FormError>{error}</FormError>
          {items.length ? (
            <Stack>
              {items.map((v) => (
                <Panel key={v.id} style={{ padding: 14, gap: 8 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}><T weight="700" style={{ flex: 1 }}>{v.title}</T><Chip role="link" onPress={() => go(`/video?data=${v.date}`)}>Assistir</Chip></View>
                  <Subtle>{longDateWithWeekday(v.date)}</Subtle>
                  <Actions style={{ marginTop: 0 }}><Btn kind="secondary" disabled={busy} onPress={() => void remove(v.date)}>Remover</Btn></Actions>
                </Panel>
              ))}
            </Stack>
          ) : <Empty>Toque no marcador, na lateral do vídeo do dia, para guardar um vídeo aqui.</Empty>}
        </>
      )}
    </ApiScreen>
  );
}
