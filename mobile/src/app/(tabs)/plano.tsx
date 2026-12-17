import { router } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { Button, ErrorNote, Pending, styles } from "@/components/ui";
import { api } from "@/lib/api";
import { longDate, monthsOf, monthTitle, type Plan } from "@/lib/reading";
import { useLoad } from "@/lib/use-load";

const loadPlan = () => api<Plan>("/api/plan");

export default function PlanScreen() {
  const { data: plan, error, reload } = useLoad(loadPlan);
  const [chosen, setChosen] = useState<string | null>(null);
  if (!plan) return <Pending error={error} retry={reload} />;
  const months = monthsOf(plan.days);
  const month = chosen ?? plan.current?.date.slice(0, 7) ?? "";
  const index = months.indexOf(month);

  return (
    <FlatList
      contentContainerStyle={styles.screen}
      data={plan.days.filter((d) => d.date.startsWith(month))}
      keyExtractor={(d) => d.date}
      ListHeaderComponent={months.length ? (
        <View style={{ gap: 12 }}>
          {error ? <ErrorNote message={error} /> : null}
          <Text accessibilityRole="header" style={styles.title}>{monthTitle(month)}</Text>
          <View style={styles.row}>
            <Button secondary title="Anterior" disabled={index <= 0} onPress={() => setChosen(months[index - 1])} />
            <Button secondary title="Próximo" disabled={index >= months.length - 1} onPress={() => setChosen(months[index + 1])} />
          </View>
        </View>
      ) : undefined}
      ListEmptyComponent={<Text style={styles.body}>O calendário de leitura será publicado em breve pela equipe.</Text>}
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" style={styles.card} onPress={() => router.push({ pathname: "/dia/[date]", params: { date: item.date } })}>
          <Text style={styles.body}>{longDate(item.date)}</Text>
          <Text style={styles.heading}>{item.title}</Text>
          <Text style={styles.body}>{item.complete ? "✓ Concluído" : `${item.done} de ${item.total} capítulos lidos`}</Text>
        </Pressable>
      )}
    />
  );
}
