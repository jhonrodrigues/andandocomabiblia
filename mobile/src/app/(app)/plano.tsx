import { useState } from "react";
import { Pressable, View } from "react-native";
import { ApiScreen } from "@/components/Screen";
import { Actions, Btn, Empty, PageHead, Panel, ProgressCard, Round, Row, Stack, Subtle, T } from "@/components/ui";
import { useApi } from "@/lib/api";
import { addDays, addMonths, longDate, monthGrid, monthTitle } from "@/lib/dates";
import { currentDay, readerHref, type Plan } from "@/lib/reading";
import { colors } from "@/lib/theme";

function Calendar({ plan, startDate }: { plan: Plan; startDate: string }) {
  const initial = plan.current?.date ?? plan.days[0].date;
  const [selected, setSelected] = useState<string | null>(initial);
  const [month, setMonth] = useState(initial.slice(0, 7));
  const { offset, days } = monthGrid(month);
  const last = addDays(startDate, plan.durationDays - 1).slice(0, 7);
  const byDate = new Map(plan.days.map((d) => [d.date, d]));
  const current = selected?.startsWith(month) ? byDate.get(selected) : undefined;

  function change(delta: number) {
    const next = addMonths(month, delta);
    setMonth(next);
    setSelected(plan.days.find((d) => d.date.startsWith(next))?.date ?? null);
  }
  const cells: (string | null)[] = [...Array<null>(offset).fill(null), ...days];
  while (cells.length % 7) cells.push(null);

  return (
    <Panel style={{ marginTop: 19 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Round icon="back" label="Mês anterior" size={38} disabled={month <= startDate.slice(0, 7)} onPress={() => change(-1)} />
        <T h size={21}>{monthTitle(month)}</T>
        <Round icon="arrow" label="Próximo mês" size={38} disabled={month >= last} onPress={() => change(1)} />
      </View>
      <View style={{ flexDirection: "row", gap: 5, marginTop: 14 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <T key={i} size={12} weight="700" color={colors.slate} style={{ flex: 1, textAlign: "center" }}>{d}</T>)}
      </View>
      <View style={{ gap: 5, marginTop: 8, marginBottom: 13 }}>
        {Array.from({ length: cells.length / 7 }, (_, w) => (
          <View key={w} style={{ flexDirection: "row", gap: 5 }}>
            {cells.slice(w * 7, w * 7 + 7).map((date, i) => {
              if (!date) return <View key={i} style={{ flex: 1 }} />;
              const entry = byDate.get(date);
              const on = selected === date;
              const state = !entry ? "leitura não publicada" : entry.complete ? "leitura concluída" : entry.done ? "leitura em andamento" : "leitura disponível";
              return (
                <Pressable key={date} accessibilityRole="button" accessibilityLabel={`${longDate(date)}, ${state}`} accessibilityState={{ selected: on, disabled: !entry }} disabled={!entry} onPress={() => setSelected(date)}
                  style={{ flex: 1, minHeight: 45, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 11, borderWidth: 1, borderColor: colors.line, backgroundColor: on ? colors.navy : colors.cream, opacity: entry ? 1 : 0.4 }}>
                  <T weight="700" color={on ? colors.cream : colors.navy} style={{ lineHeight: 20 }}>{Number(date.slice(-2))}</T>
                  <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: entry?.complete ? colors.orange : entry?.done ? (on ? colors.cream : colors.slate) : "transparent" }} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <T size={12} color={colors.slate}>● Concluído   ◐ Em andamento   — Não publicado</T>
      {current ? (
        <View style={{ borderTopWidth: 1, borderColor: colors.line, paddingTop: 16, marginTop: 18 }}>
          <T h size={20}>{longDate(current.date)}</T>
          <Subtle style={{ marginTop: 5 }}>{current.done} de {current.total} capítulos lidos</Subtle>
          <Stack style={{ marginTop: 19 }}>{current.chapters.map((c) => <Row key={`${c.bookId}:${c.chapter}`} icon={c.read ? "check" : "book"} title={c.reference} detail={c.read ? "Lido" : "Abrir capítulo"} href={readerHref({ ...c, date: current.date })} chevron />)}</Stack>
          <Actions><Btn kind="secondary" href={`/leitura/${current.date}`}>Ver lista do dia</Btn></Actions>
        </View>
      ) : <View style={{ marginTop: 18 }}><Empty>Nenhuma leitura publicada neste mês.</Empty></View>}
    </Panel>
  );
}

export default function PlanScreen() {
  return (
    <ApiScreen source={useApi<Plan>("/api/plan")}>
      {(plan) => {
        const day = currentDay(plan);
        return <>
          <PageHead title="Plano anual" detail="Acompanhe o calendário de leitura de 2027." back={null} />
          {day ? <View style={{ marginBottom: 11 }}><Row icon="book" chevron href={`/leitura/${day.date}`} title={plan.current?.isToday ? "Leitura de hoje" : day.date < plan.today ? "Última leitura publicada" : "Próxima leitura"} detail={`${longDate(day.date)} · ${day.done} de ${day.total} capítulos lidos`} /></View> : null}
          <ProgressCard days={plan.stats.daysComplete} total={plan.durationDays} />
          {plan.days.length && plan.startDate ? <Calendar plan={plan} startDate={plan.startDate} /> : <View style={{ marginTop: 19 }}><Empty>O calendário de leitura será publicado em breve pela equipe.</Empty></View>}
        </>;
      }}
    </ApiScreen>
  );
}
