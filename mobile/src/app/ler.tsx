import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, ErrorNote, Pending, styles } from "@/components/ui";
import { api } from "@/lib/api";
import { pickEdition, type Edition, type Plan } from "@/lib/reading";
import { colors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

interface ChapterText { reference: string; verses: { number: number; text: string }[]; source: { simulated: boolean } }

export default function ReaderScreen() {
  const { bookId, chapter, date } = useLocalSearchParams<{ bookId: string; chapter: string; date: string }>();
  // A chave descarta o texto anterior ao trocar de capítulo.
  return <Reader key={`${date}:${bookId}:${chapter}`} bookId={Number(bookId)} chapter={Number(chapter)} date={date} />;
}

function Reader({ bookId, chapter, date }: { bookId: number; chapter: number; date: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [plan, { editions }, pref] = await Promise.all([
      api<Plan>("/api/plan"),
      api<{ editions: Edition[] }>("/api/bible/editions"),
      api<{ editionCode: string | null; fontSize: number }>("/api/reader/preferences"),
    ]);
    const edition = pickEdition(editions, pref.editionCode);
    if (!edition) throw new Error("Nenhuma edição da Bíblia está ativa no momento. Avise a equipe da campanha.");
    const text = await api<ChapterText>(`/api/bible/chapter?edition=${encodeURIComponent(edition.code)}&book=${bookId}&chapter=${chapter}`);
    // "Continuar leitura" é conveniência: se falhar, não atrapalha a leitura.
    void api("/api/reader/position", { method: "PUT", body: { bookId, chapter, editionCode: edition.code, planDate: date } }).catch(() => undefined);
    return { day: plan.days.find((d) => d.date === date), edition, fontSize: pref.fontSize, text };
  }, [bookId, chapter, date]);
  const { data, error, reload } = useLoad(load);
  if (!data) return <Pending error={error} retry={reload} />;

  const { day, edition, fontSize, text } = data;
  const index = day?.chapters.findIndex((c) => c.bookId === bookId && c.chapter === chapter) ?? -1;
  const current = day?.chapters[index];
  const next = index < 0 ? undefined : day?.chapters[index + 1];

  async function toggle(read: boolean) {
    setBusy(true);
    setFailed(null);
    try {
      await api("/api/progress", { method: read ? "DELETE" : "PUT", body: { date, bookId, chapter } });
      await reload();
    } catch (e) {
      setFailed((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: text.reference }} />
      <ScrollView contentContainerStyle={styles.screen}>
        <Text style={styles.body}>{edition.name}</Text>
        {text.source.simulated ? <ErrorNote message="Texto simulado para testes. Não é o texto bíblico." /> : null}
        {text.verses.map((v) => (
          <Text key={v.number} selectable style={{ fontSize, lineHeight: fontSize * 1.6, color: colors.navy }}>
            <Text style={{ fontWeight: "700", fontSize: fontSize * 0.75 }}>{v.number} </Text>{v.text}
          </Text>
        ))}
        {failed ?? error ? <ErrorNote message={(failed ?? error)!} /> : null}
        {current ? <Button title={current.read ? "Desmarcar leitura" : "Marcar como lido"} secondary={current.read} disabled={busy} onPress={() => void toggle(current.read)} /> : null}
        {next ? <Button secondary title={`Próximo: ${next.reference}`} onPress={() => router.replace({ pathname: "/ler", params: { bookId: next.bookId, chapter: next.chapter, date } })} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
