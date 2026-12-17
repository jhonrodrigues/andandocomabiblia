import { router } from "expo-router";
import { ScrollView, Text } from "react-native";
import { Button, Card, ErrorNote, Pending, styles } from "@/components/ui";
import { api } from "@/lib/api";
import type { Plan } from "@/lib/reading";
import { useLoad } from "@/lib/use-load";

const loadPlan = () => api<Plan>("/api/plan");

export default function Home() {
  const { data: plan, error, reload } = useLoad(loadPlan);
  if (!plan) return <Pending error={error} retry={reload} />;
  const day = plan.days.find((d) => d.date === plan.current?.date);
  const next = day?.chapters.find((c) => !c.read);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>Olá, {plan.user.name}!</Text>
      {error ? <ErrorNote message={error} /> : null}
      <Card dark>
        <Text style={[styles.body, styles.onDark]}>{plan.current && !plan.current.isToday ? "Próxima leitura" : "Leitura de hoje"}</Text>
        <Text style={[styles.title, styles.onDark]}>{day?.title ?? "Leitura ainda indisponível"}</Text>
        <Text style={[styles.body, styles.onDark]}>{day ? `${day.done} de ${day.total} capítulos lidos` : "A equipe ainda não publicou as leituras. Volte em breve."}</Text>
        {day ? (
          <Button title={day.complete ? "Rever leitura" : "Ler agora"} onPress={() => next
            ? router.push({ pathname: "/ler", params: { bookId: next.bookId, chapter: next.chapter, date: day.date } })
            : router.push({ pathname: "/dia/[date]", params: { date: day.date } })} />
        ) : null}
      </Card>
      <Card>
        <Text style={styles.heading}>{plan.stats.daysComplete} de {plan.durationDays} dias concluídos</Text>
        <Text style={styles.body}>Sequência de leitura: {plan.stats.streak} {plan.stats.streak === 1 ? "dia" : "dias"}</Text>
      </Card>
    </ScrollView>
  );
}
