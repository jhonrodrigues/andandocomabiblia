import { View } from "react-native";
import { Screen } from "@/components/Screen";
import { BoxIcon, Btn, PageHead, Pending, Row, Stack, T } from "@/components/ui";
import { useApi } from "@/lib/api";
import { longDate } from "@/lib/dates";
import { currentDay, readerHref, type Book, type Plan, type Position } from "@/lib/reading";
import { colors } from "@/lib/theme";

export default function BibleHome() {
  const planApi = useApi<Plan>("/api/plan");
  const positionApi = useApi<{ position: Position | null }>("/api/reader/position");
  const booksApi = useApi<{ books: Book[] }>("/api/bible/books");
  const sources = [planApi, positionApi, booksApi];
  const reload = () => Promise.all(sources.map((s) => s.reload()));
  const plan = planApi.data;
  if (!plan || !positionApi.data || !booksApi.data) return <Screen refresh={reload}><Pending error={sources.find((s) => s.error)?.error ?? null} retry={() => void reload()} /></Screen>;

  const { position } = positionApi.data;
  const day = currentDay(plan);
  const pending = day?.chapters.find((c) => !c.read);
  const reference = position ? `${booksApi.data.books.find((b) => b.id === position.bookId)?.name} ${position.chapter}${position.editionCode ? ` · ${position.editionCode}` : ""}` : pending?.reference;
  const resume = position ? readerHref({ ...position, edition: position.editionCode, date: position.planDate, free: !position.planDate }) : pending && day ? readerHref({ ...pending, date: day.date }) : "/biblia/explorar";
  return (
    <Screen refresh={reload}>
      <PageHead title="Bíblia" detail="Escolha como continuar sua caminhada." back={null} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 13, padding: 17, borderRadius: 20, backgroundColor: colors.navy }}>
        <BoxIcon name="book" />
        <View style={{ flex: 1, minWidth: 190 }}>
          <T h size={23} color={colors.cream}>{position ? "Continue de onde parou" : "Comece sua leitura"}</T>
          <T size={14} color="#e1e8ea" style={{ marginTop: 7 }}>{reference ? `${position ? "Você parou em " : "Próximo capítulo: "}${reference}` : "Escolha um livro e comece a ler."}</T>
        </View>
        <Btn icon="book" href={resume}>{position ? "Continuar leitura" : "Começar leitura"}</Btn>
      </View>
      <Stack style={{ marginTop: 19 }}>
        <Row icon="cal" chevron href={day ? `/leitura/${day.date}` : "/plano"} title={day ? (plan.current?.isToday ? "Leitura de hoje" : day.date < plan.today ? "Última leitura publicada" : "Próxima leitura") : "Leitura do plano"} detail={day ? `${longDate(day.date)} · ${day.done} de ${day.total} capítulos lidos` : "Veja as leituras publicadas"} />
        <Row icon="book" chevron href="/biblia/explorar" title="Explorar a Bíblia" detail="Escolha edição, livro e capítulo" />
        <Row icon="save" chevron href="/biblia/salvos" title="Versículos salvos" detail="Reveja seus versículos e notas" />
      </Stack>
    </Screen>
  );
}
