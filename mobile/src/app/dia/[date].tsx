import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";
import { ErrorNote, Pending, styles } from "@/components/ui";
import { api } from "@/lib/api";
import { longDate, type Plan } from "@/lib/reading";
import { useLoad } from "@/lib/use-load";

const loadPlan = () => api<Plan>("/api/plan");

export default function DayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const { data: plan, error, reload } = useLoad(loadPlan);
  if (!plan) return <Pending error={error} retry={reload} />;
  const day = plan.days.find((d) => d.date === date);
  if (!day) return <Pending error="Esta leitura não está publicada." retry={reload} />;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.body}>{longDate(day.date)}</Text>
      <Text accessibilityRole="header" style={styles.title}>{day.title}</Text>
      {error ? <ErrorNote message={error} /> : null}
      {day.chapters.map((c) => (
        <Pressable key={`${c.bookId}:${c.chapter}`} accessibilityRole="button" style={[styles.card, styles.row]}
          onPress={() => router.push({ pathname: "/ler", params: { bookId: c.bookId, chapter: c.chapter, date: day.date } })}>
          <Text style={[styles.heading, { flex: 1 }]}>{c.reference}</Text>
          <Text style={styles.body}>{c.read ? "✓ Lido" : "Ler"}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
