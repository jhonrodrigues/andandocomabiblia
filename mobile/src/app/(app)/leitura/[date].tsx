import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { DayCelebration } from "@/components/DayCelebration";
import { Icon } from "@/components/Icon";
import { ApiScreen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Actions, BoxIcon, Btn, Empty, go, Meter, PageHead, Panel, s, Stack, Status, T } from "@/components/ui";
import { api, useApi } from "@/lib/api";
import { longDate } from "@/lib/dates";
import { useReducedMotion } from "@/lib/motion";
import { readerHref, type Chapter, type Plan } from "@/lib/reading";
import { syncReminders } from "@/lib/reminders";
import { colors } from "@/lib/theme";

const key = (c: { bookId: number; chapter: number }) => `${c.bookId}:${c.chapter}`;

export default function DayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const source = useApi<Plan>("/api/plan");
  const toast = useToast();
  // Marcação otimista: vale só até o servidor responder.
  const [pending, setPending] = useState<{ key: string; read: boolean } | null>(null);
  const [error, setError] = useState("");
  const [celebrating, setCelebrating] = useState(false);
  const reduced = useReducedMotion();

  async function toggle(c: Chapter) {
    setPending({ key: key(c), read: !c.read });
    setError("");
    try {
      const { day } = await api<{ day: { complete: boolean } }>("/api/progress", c.read ? "DELETE" : "PUT", { date, bookId: c.bookId, chapter: c.chapter });
      await source.reload();
      const finished = !c.read && day.complete;
      setCelebrating(finished);
      toast(c.read ? "Marcação removida." : finished ? "Leitura do dia concluída!" : "Capítulo marcado como lido.");
      void syncReminders();
    } catch {
      setError("Não foi possível salvar agora. Sua marcação não foi alterada. Tente novamente.");
    } finally {
      setPending(null);
    }
  }

  return (
    <>
    <ApiScreen source={source}>
      {(plan) => {
        const day = plan.days.find((d) => d.date === date);
        const isToday = date === plan.today;
        if (!day) return <><PageHead title="Leitura do dia" back="/plano" /><Empty>Esta leitura não está publicada.</Empty></>;
        const chapters = day.chapters.map((c) => (pending?.key === key(c) ? { ...c, read: pending.read } : c));
        const done = chapters.filter((c) => c.read).length;
        return (
          <>
            <PageHead title={isToday ? "Leitura de hoje" : "Leitura do dia"} detail={longDate(date)} back={isToday ? "/biblia" : "/plano"} />
            <Panel>
              <View style={s.line}>
                <BoxIcon name="book" />
                <View style={s.fill}><T h size={17} accessibilityRole="text">Capítulos do dia</T><T size={13} color={colors.slate}>{done} de {chapters.length} capítulos lidos</T></View>
              </View>
              <Meter value={done} max={chapters.length} label="Capítulos lidos no dia" />
            </Panel>
            <Stack gap={8} style={{ marginTop: 19 }}>
              {chapters.map((c) => (
                <View key={key(c)} style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 14, overflow: "hidden", minHeight: 57, backgroundColor: c.read ? "#fcf0e5" : colors.cream }}>
                  <Pressable accessibilityRole="link" accessibilityLabel={`Abrir ${c.reference}`} onPress={() => go(readerHref({ ...c, date }))} style={[s.line, { flex: 1, paddingVertical: 10, paddingHorizontal: 8, gap: 10 }]}>
                    <BoxIcon name="book" size={36} />
                    <View style={s.fill}><T weight="700">{c.reference}</T><T size={13} color={colors.slate}>{c.read ? "Leitura concluída" : "Abrir capítulo"}</T></View>
                    <Icon name="next" size={17} />
                  </Pressable>
                  <Pressable accessibilityRole="checkbox" accessibilityLabel={`${c.read ? "Lido" : "Marcar lido"} ${c.reference}`} accessibilityState={{ checked: c.read, disabled: !!pending }} disabled={!!pending} onPress={() => void toggle(day.chapters.find((d) => key(d) === key(c))!)} style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 14, paddingHorizontal: 8 }}>
                    <View style={[s.check, c.read && { backgroundColor: colors.navy, borderColor: colors.navy }]}>{c.read ? <Icon name="check" size={14} color={colors.cream} stroke={3} /> : null}</View>
                    <T size={12} weight="700" color={colors.slate} style={{ width: 46, lineHeight: 16 }}>{c.read ? "Lido" : "Marcar lido"}</T>
                  </Pressable>
                </View>
              ))}
            </Stack>
            {error ? <Status error>{error}</Status> : null}
            {done === chapters.length ? <Status>Leitura concluída. Seu progresso foi atualizado.</Status> : null}
            <Actions><Btn kind="secondary" icon="cal" href="/plano">Ver calendário</Btn></Actions>
          </>
        );
      }}
    </ApiScreen>
    {celebrating ? <DayCelebration reduced={reduced} /> : null}
    </>
  );
}
