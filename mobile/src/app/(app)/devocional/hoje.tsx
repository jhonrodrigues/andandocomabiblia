import { ImageBackground } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, BackHandler, PanResponder, Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Btn, Empty, go, PageHead, Pending, T, Unavailable } from "@/components/ui";
import { VideoPlaceholder, VideoStage } from "@/components/VideoStage";
import { api, useApi } from "@/lib/api";
import { longDateWithWeekday } from "@/lib/dates";
import { useReducedMotion } from "@/lib/motion";
import { edgeFling, stageSwipe } from "@/lib/reading";
import { colors } from "@/lib/theme";
import type { Daily, TextContent } from "@/lib/types";

const NAMES = { verse: "Versículo", video: "Vídeo", devotional: "Reflexão", prayer: "Oração" } as const;
type Kind = keyof typeof NAMES;
const hero = require("../../../../assets/hero.jpg");

const DayLabel = ({ children, color }: { children: string; color: string }) => <T size={12} weight="700" color={color} style={{ letterSpacing: 0.96, textTransform: "uppercase" }}>{children}</T>;

function Backdrop({ image, children }: { image?: string | null; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ImageBackground source={image ? { uri: image } : hero} contentFit="cover" imageStyle={{ width: "100%", height: "100%" }} style={{ flex: 1 }}>
      <LinearGradient colors={image ? ["#11253299", "#112532b8"] : ["#112532a8", "#112532e6"]} style={{ flex: 1, paddingTop: 70 + insets.top, paddingBottom: 80 + insets.bottom, paddingHorizontal: 27 }}>
        <ScrollView alwaysBounceVertical={false} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center" }}>{children}</ScrollView>
      </LinearGradient>
    </ImageBackground>
  );
}

/** "5vh" do site, entre um mínimo e um máximo. */
function useFluid(min: number, max: number) {
  return Math.min(max, Math.max(min, useWindowDimensions().height * 0.05));
}

interface Edges { top: boolean; end: boolean; scrollable: boolean }

function TextStage({ kind, content, last, past, edges, step }: { kind: Kind; content: TextContent; last: boolean; past: boolean; edges: (e: Edges) => void; step: (dir: -1 | 1) => void }) {
  const insets = useSafeAreaInsets();
  const titleSize = useFluid(32, 46);
  const size = useRef({ view: 0, content: 0, y: 0 });
  const report = () => { const { view, content: full, y } = size.current; edges({ top: y <= 2, end: full - view - y <= 2, scrollable: full - view > 2 }); };
  const at = (y: number) => ({ top: y <= 2, end: size.current.content - size.current.view - y <= 2 });
  const from = useRef({ top: false, end: false });
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.cream }} scrollEventThrottle={32} alwaysBounceVertical={false}
      onLayout={(e) => { size.current.view = e.nativeEvent.layout.height; report(); }} onContentSizeChange={(_, h) => { size.current.content = h; report(); }} onScroll={(e) => { size.current.y = e.nativeEvent.contentOffset.y; report(); }}
      // iOS: em texto longo a rolagem fica com o gesto; puxar além da borda, começando nela, troca de etapa.
      // Android: a rolagem não passa da borda e pode tomar o toque do PanResponder; vale a velocidade do dedo.
      onScrollBeginDrag={(e) => { from.current = at(e.nativeEvent.contentOffset.y); }}
      onScrollEndDrag={(e) => {
        const y = e.nativeEvent.contentOffset.y;
        if (Platform.OS === "android") { const dir = edgeFling(from.current, at(y), e.nativeEvent.velocity?.y ?? 0); if (dir) step(dir); }
        else if (from.current.top && y < -45) step(-1); else if (from.current.end && y > size.current.content - size.current.view + 45) step(1);
      }}
      contentContainerStyle={{ paddingTop: 110 + insets.top, paddingBottom: 110 + insets.bottom, paddingHorizontal: 27 }}>
      <DayLabel color="#94500f">{`${NAMES[kind]} do dia`}</DayLabel>
      <T h size={titleSize} style={{ marginTop: 18, marginBottom: 28 }}>{content.title}</T>
      {content.author ? <T size={18} color={colors.slate} style={{ marginBottom: 18 }}>Por {content.author}</T> : null}
      {content.body.split(/\n{2,}/).map((p, i) => <T key={i} size={18} style={{ lineHeight: 30, marginTop: i ? 18 : 0 }}>{p}</T>)}
      <View style={{ marginTop: 36, paddingTop: 20, borderTopWidth: 1, borderColor: colors.line }}><T size={14} weight="700" color={colors.slate}>{last ? past ? "Fim do devocional" : "Fim do devocional de hoje" : "Fim da reflexão"}</T></View>
    </ScrollView>
  );
}

function Journey({ daily }: { daily: Daily }) {
  // Dia anterior é só para rever: nada é registrado, e fechar volta à lista.
  const { past } = daily;
  const close = () => router.dismissTo(past ? "/devocional/anteriores" : "/");
  const kinds = (["verse", "video", "devotional", "prayer"] as const).filter((k) => daily[k]);
  const toast = useToast();
  const verseSize = useFluid(25, 42);
  const doneSize = useFluid(28, 42);
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [height, setHeight] = useState(0);
  const [offset] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  const edges = useRef<Partial<Record<Kind, Edges>>>({});
  const position = done ? kinds.length : index;
  const kind = kinds[index];
  const last = index === kinds.length - 1;
  const light = done || kind === "verse" || kind === "video";

  useEffect(() => {
    Animated.parallel([offset, drag].map((v) => Animated.timing(v, { toValue: v === offset ? -position * height : 0, duration: reduced ? 0 : 220, useNativeDriver: true }))).start();
  }, [position, height, reduced, offset, drag]);
  useEffect(() => { AccessibilityInfo.announceForAccessibility(done ? "Devocional de hoje concluído!" : `${NAMES[kind]}: etapa ${index + 1} de ${kinds.length}`); }, [done, index, kind, kinds.length]);

  async function finish() {
    if (past) return close();
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      await api("/api/devotional/complete", "POST");
      setDone(true);
    } catch {
      toast("Não foi possível registrar. Tente novamente.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  function step(dir: -1 | 1) {
    if (done || busy) return;
    if (dir > 0 && last) void finish();
    else setIndex(Math.min(kinds.length - 1, Math.max(0, index + dir)));
  }
  // Voltar do Android recua uma etapa antes de sair, como um gesto para baixo.
  const latest = useRef({ step, index, last, done, busy, kind });
  useEffect(() => { latest.current = { step, index, last, done, busy, kind }; });
  useEffect(() => {
    if (!focused) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { const l = latest.current; if (l.done || l.index === 0) return false; l.step(-1); return true; });
    return () => sub.remove();
  }, [focused]);

  const [pan] = useState(() => {
    const allowed = (dy: number) => {
      const l = latest.current;
      if (l.done || l.busy || (dy > 0 && l.index === 0)) return false;
      const e = edges.current[l.kind];
      if (!e?.scrollable) return true;
      return Platform.OS === "android" && (dy < 0 ? e.end : e.top);
    };
    const reset = () => Animated.timing(drag, { toValue: 0, duration: 160, useNativeDriver: true }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => g.numberActiveTouches === 1 && Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4 && allowed(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => drag.setValue(allowed(g.dy) && !(g.dy < 0 && latest.current.last) ? g.dy : 0),
      onPanResponderTerminate: reset,
      onPanResponderRelease: (_, g) => {
        const dir = stageSwipe(g, g.vy);
        if (!dir || !allowed(g.dy)) return reset();
        if (dir > 0 && latest.current.last) reset();
        latest.current.step(dir);
      },
    });
  });

  const stage = (k: Kind, i: number) => {
    if (k === "verse" && daily.verse) return (
      <Backdrop image={daily.verse.image}>
        <DayLabel color="#ffd5b5">Versículo do dia</DayLabel>
        <T size={verseSize} weight="700" color={colors.cream} style={{ lineHeight: verseSize * 1.18, letterSpacing: verseSize * -0.035, textAlign: "center", marginVertical: 22 }}>“{daily.verse.body}”</T>
        <T size={14} weight="700" color={colors.cream} style={{ textAlign: "center" }}>{daily.verse.title}{daily.verse.edition ? ` · ${daily.verse.edition}` : ""}</T>
        {past ? null : <T size={13} color={colors.cream} accessibilityRole="link" onPress={() => go("/versiculo")} style={{ marginTop: 20, padding: 8, textDecorationLine: "underline" }}>Criar imagem para compartilhar</T>}
      </Backdrop>
    );
    if (k === "video" && daily.video) return !done && Math.abs(i - index) <= (daily.video.source.kind === "local" ? 1 : 0) ? <VideoStage video={daily.video} date={daily.date} embedded active={i === index} /> : <VideoPlaceholder />;
    const content = daily[k] as TextContent;
    return <TextStage kind={k} content={content} last={i === kinds.length - 1} past={past} step={step} edges={(e) => { edges.current[k] = e; }} />;
  };
  const control = (children: ReactNode, label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 44, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: "#ffffff7a", borderRadius: 99, backgroundColor: "#112532d9", opacity: pressed || busy ? 0.7 : 1 })}><T size={13} weight="700" color={colors.cream}>{children}</T></Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy, overflow: "hidden" }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)} {...pan.panHandlers}>
      {focused ? <StatusBar style={light ? "light" : "dark"} /> : null}
      {height ? (
        <Animated.View style={{ transform: [{ translateY: Animated.add(offset, drag) }] }}>
          {kinds.map((k, i) => { const hidden = done || i !== index; return <View key={k} style={{ height }} pointerEvents={hidden ? "none" : "auto"} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}>{stage(k, i)}</View>; })}
          <View style={{ height }}>
            {done ? (
              <Backdrop>
                <View style={{ width: 84, height: 84, borderRadius: 42, marginBottom: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream }}><Icon name="check" size={44} stroke={2.5} /></View>
                <T h size={doneSize} color={colors.cream} style={{ textAlign: "center", marginBottom: 16 }}>Devocional de hoje concluído!</T>
                <T size={14} weight="700" color={colors.cream}>{longDateWithWeekday(daily.date)}</T>
                <View style={{ marginTop: 32 }}><Btn onPress={() => router.dismissTo("/")}>Voltar ao início</Btn></View>
              </Backdrop>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
      <LinearGradient pointerEvents="box-none" colors={light ? ["#112532a8", "#11253200"] : ["#fffdfb", "#fffdfb", "#fffdfb00"]} style={{ position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 12 + insets.top, paddingHorizontal: 16, paddingBottom: 20 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={past ? "Fechar e voltar aos devocionais anteriores" : "Fechar devocional e voltar ao início"} onPress={close} style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "#11253299" }}><Icon name="close" color={colors.cream} /></Pressable>
        <T size={12} weight="700" color={light ? colors.cream : colors.navy} style={{ flex: 1 }}>{past ? longDateWithWeekday(daily.date) : "Devocional de hoje"}</T>
        {done ? null : <T size={12} weight="700" color={light ? colors.cream : colors.navy}>{index + 1} de {kinds.length}</T>}
      </LinearGradient>
      {done ? null : (
        <LinearGradient pointerEvents="box-none" colors={light ? ["#11253200", "#112532d9"] : ["#fffdfb00", "#fffdfb", "#fffdfb"]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 14 + insets.bottom }}>
          {index ? control("↑  Anterior", `Etapa anterior: ${NAMES[kinds[index - 1]]}`, () => step(-1)) : <View style={{ width: 80 }} />}
          <T size={11} weight="700" color={light ? colors.cream : colors.slate} accessibilityElementsHidden importantForAccessibility="no">Deslize</T>
          {last ? control(past ? "Fechar" : busy ? "Registrando…" : "Concluir", past ? "Fechar e voltar aos devocionais anteriores" : "Concluir devocional", () => step(1)) : control(`${NAMES[kinds[index + 1]]}  ↓`, `Próxima etapa: ${NAMES[kinds[index + 1]]}`, () => step(1))}
        </LinearGradient>
      )}
    </View>
  );
}

export default function Today() {
  const { data: date } = useLocalSearchParams<{ data?: string }>();
  const { data, error, reload } = useApi<Daily>(`/api/daily${date ? `?date=${encodeURIComponent(date)}` : ""}`);
  if (!data) return <Screen refresh={reload}><Pending error={error} retry={() => void reload()} /></Screen>;
  const empty = !data.verse && !data.video && !data.devotional && !data.prayer;
  if (empty && data.past) return <Screen refresh={reload}><PageHead title="Devocional" detail={longDateWithWeekday(data.date)} back="/devocional/anteriores" /><Empty>Não há devocional publicado neste dia.</Empty></Screen>;
  if (empty) return <Screen refresh={reload}><Unavailable title="Devocional de hoje" detail={longDateWithWeekday(data.date)} what="O conteúdo de hoje ainda não foi publicado" note="Volte mais tarde." /></Screen>;
  return <Journey key={data.date} daily={data} />;
}
