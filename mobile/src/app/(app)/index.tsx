import { ImageBackground } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, View } from "react-native";
import { HomePrompt } from "@/components/HomePrompt";
import { Screen } from "@/components/Screen";
import { Btn, go, Label, Panel, Pending, ProgressCard, Round, Row, Status, T, Tile } from "@/components/ui";
import { useApi } from "@/lib/api";
import { greeting } from "@/lib/dates";
import { currentDay, readerHref, type Plan, type Position } from "@/lib/reading";
import { colors } from "@/lib/theme";
import type { Daily, Ebd } from "@/lib/types";

const hero = require("../../../assets/hero.jpg");

function DailyCard({ daily }: { daily: Daily }) {
  const { verse, video, devotional, prayer } = daily;
  if (!verse && !video && !devotional && !prayer) return null;
  return (
    <Pressable accessibilityRole="link" onPress={() => go("/devocional/hoje")} style={{ marginBottom: 16, borderRadius: 23, overflow: "hidden", backgroundColor: colors.navy }}>
      <ImageBackground source={verse?.image ? { uri: verse.image } : hero} contentFit="cover" imageStyle={st.image}>
        <LinearGradient colors={verse?.image ? ["#112532ed", "#112532b8"] : ["#112532f2", "#214958d9"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: verse?.image ? 0 : 1 }} style={{ paddingVertical: 22, paddingHorizontal: 18, gap: 12, alignItems: "flex-start" }}>
          <T size={12} weight="700" color="#ffd5b5" style={{ letterSpacing: 0.96, textTransform: "uppercase" }}>{verse ? "Versículo do dia" : "Devocional de hoje"}</T>
          <T size={24} weight="700" color={colors.cream} style={{ lineHeight: 29, letterSpacing: -0.72 }}>{verse ? `“${verse.body}”` : (video ?? devotional ?? prayer)!.title}</T>
          {verse ? <T size={14} weight="700" color="#fff1e7">{verse.title}{verse.edition ? ` (${verse.edition})` : ""}</T> : null}
          <View style={{ marginTop: 4, paddingVertical: 9, paddingHorizontal: 15, borderRadius: 99, backgroundColor: colors.cream }}><T size={14} weight="700">Abrir devocional   →</T></View>
        </LinearGradient>
      </ImageBackground>
    </Pressable>
  );
}

export default function Home() {
  const planApi = useApi<Plan>("/api/plan");
  const dailyApi = useApi<Daily>("/api/daily");
  const ebdApi = useApi<Ebd>("/api/ebd");
  const positionApi = useApi<{ position: Position | null }>("/api/reader/position");
  const sources = [planApi, dailyApi, ebdApi, positionApi];
  const reload = () => Promise.all(sources.map((s) => s.reload()));
  const error = sources.find((s) => s.error)?.error ?? null;
  const plan = planApi.data;
  const position = positionApi.data?.position;
  if (!plan || !dailyApi.data || !ebdApi.data) return <Screen refresh={reload}><Pending error={error} retry={() => void reload()} /></Screen>;

  const day = currentDay(plan);
  const next = day?.chapters.find((c) => !c.read);
  const { streak, daysComplete } = plan.stats;
  return (
    <Screen refresh={reload}>
      <HomePrompt />
      <View style={{ marginBottom: 15 }}>
        <T h size={37}>{greeting()}, {plan.user.name}!</T>
        <T color={colors.slate} style={{ marginTop: 8 }}>Que a Palavra de Deus guie os seus passos hoje.</T>
      </View>
      {error ? <View style={{ marginBottom: 15 }}><Status error>{error}</Status></View> : null}
      <DailyCard daily={dailyApi.data} />
      <Pressable accessibilityRole="link" onPress={() => go("/devocional/anteriores")} style={{ alignSelf: "flex-end", justifyContent: "center", minHeight: 44, marginTop: -8, marginBottom: 8 }}><T size={14} weight="700">Devocionais anteriores   →</T></Pressable>
      <ImageBackground source={hero} contentFit="cover" imageStyle={st.image} style={{ minHeight: 203, borderRadius: 23, overflow: "hidden", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.cream }}>
        <LinearGradient colors={["#fffdfb", "#fffdfbef", "#fffdfbba"]} locations={[0.1, 0.6, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[StyleSheet.absoluteFill]} />
        <View style={{ flex: 1, paddingVertical: 20, paddingHorizontal: 15, gap: 11, justifyContent: "center" }}>
          <Label color={colors.rust}>{plan.current && !plan.current.isToday ? "Próxima leitura do plano" : "Plano · leitura de hoje"}</Label>
          <T h size={31}>{day?.title ?? "Leitura ainda indisponível"}</T>
          <T size={15} style={{ maxWidth: 290 }}>{day ? `${day.done} de ${day.total} capítulos marcados como lidos` : "A equipe ainda não publicou as leituras. Volte em breve."}</T>
          <View style={{ marginTop: 5 }}>
            {day ? <Btn icon="book" href={next ? readerHref({ ...next, date: day.date }) : `/leitura/${day.date}`}>{day.complete ? "Rever leitura" : "Ler agora"}</Btn> : <Btn icon="book" href="/biblia">Abrir a Bíblia</Btn>}
          </View>
        </View>
      </ImageBackground>
      <View style={{ marginTop: 11, gap: 10 }}>
        <ProgressCard days={daysComplete} total={plan.durationDays} />
        <View style={{ flexDirection: "row", gap: 11 }}>
          <Tile icon="book" title={position ? "Continuar na Bíblia" : "Explorar a Bíblia"} detail={position ? `Você parou em ${position.reference}` : "Escolha um livro e capítulo"}
            href={position ? readerHref({ ...position, edition: position.editionCode, free: true }) : "/biblia/explorar"} />
          <Tile icon="people" title="Comunidade" detail="Caminhe com a igreja" href="/comunidade" />
        </View>
        <Row icon="flame" title="Sequência de leitura" detail={`${streak} dias seguidos`} href="/jornada" chevron />
        <Panel dark style={{ flexDirection: "row", alignItems: "center", gap: 9, marginTop: 2 }}>
          <View style={{ flex: 1 }}>
            <Label color={colors.label}>Escola Bíblica Dominical</Label>
            <T h size={21} color={colors.cream} style={{ marginVertical: 7 }}>{ebdApi.data.done ? "Presença confirmada" : "EBD neste domingo"}</T>
            <T size={14} color="#eee5dc">9h–9h50 ou 17h–17h50</T>
          </View>
          <Round icon="arrow" label="Abrir EBD" size={37} onPress={() => go("/ebd")} />
        </Panel>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({ image: { width: "100%", height: "100%" } });
