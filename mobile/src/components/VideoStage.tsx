import { useEvent, useEventListener } from "expo";
import { ImageBackground } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useIsFocused } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useRef, useState } from "react";
import { Animated, Linking, Pressable, Share, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { api, API_URL, authHeaders } from "@/lib/api";
import { longDateWithWeekday } from "@/lib/dates";
import { useReducedMotion } from "@/lib/motion";
import { colors } from "@/lib/theme";
import type { VideoContent } from "@/lib/types";
import { Icon, type IconName } from "./Icon";
import { useToast } from "./toast";
import { T } from "./ui";
import { VideoComments } from "./VideoComments";

const LIKE = "#ff7a2f";
const DOUBLE_TAP_MS = 260;
const hero = require("../../assets/hero.jpg");
const shadow = { textShadowColor: "#000a", textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } };
const compact = (n: number) => (n < 1000 ? String(n) : `${String(Math.round(n / 100) / 10).replace(".", ",")} mil`);

export const VideoPlaceholder = () => <ImageBackground source={hero} imageStyle={{ width: "100%", height: "100%" }} style={StyleSheet.absoluteFill} contentFit="cover"><LinearGradient colors={["#11253277", "#112532cc"]} style={StyleSheet.absoluteFill} /></ImageBackground>;

function YouTube({ id, title }: { id: string; title: string }) {
  const { width } = useWindowDimensions();
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0`;
  // baseUrl do site: o YouTube recusa a incorporação sem página de origem.
  const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body{margin:0;height:100%;background:#000}iframe{width:100%;height:100%;border:0}</style><iframe src="${src}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  return (
    <View style={[StyleSheet.absoluteFill, { justifyContent: "center", backgroundColor: "#000" }]}>
      <WebView accessibilityLabel={title} source={{ html, baseUrl: API_URL }} style={{ flex: 0, width, height: (width * 9) / 16, backgroundColor: "#000" }} scrollEnabled={false} allowsInlineMediaPlayback allowsFullscreenVideo mediaPlaybackRequiresUserAction={false} setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(r) => {
          if (r.isTopFrame === false || r.url === "about:blank" || r.url.replace(/\/$/, "") === API_URL) return true;
          if (r.url.startsWith("https://")) void Linking.openURL(r.url);
          return false;
        }} />
    </View>
  );
}

function LocalVideo({ id, title, active, bottom, onDoubleTap, onError }: { id: string; title: string; active: boolean; bottom: number; onDoubleTap: () => void; onError: () => void }) {
  const { width } = useWindowDimensions();
  const [source] = useState(() => ({ uri: `${API_URL}/api/video/${id}`, headers: authHeaders() }));
  const player = useVideoPlayer(source, (p) => { p.loop = true; p.timeUpdateEventInterval = 0.25; });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const [portrait, setPortrait] = useState(true);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const tap = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(tap.current), []);
  useEffect(() => { if (active) player.play(); else player.pause(); }, [active, player]);
  useEventListener(player, "statusChange", ({ status }) => { if (status === "error") onError(); });
  useEventListener(player, "timeUpdate", ({ currentTime }) => setProgress(player.duration ? currentTime / player.duration : 0));
  useEventListener(player, "sourceLoad", ({ availableVideoTracks: [track] }) => { if (track) setPortrait(track.size.width <= track.size.height); });

  const toggle = () => { if (isPlaying) player.pause(); else player.play(); setPaused(isPlaying); };
  const seek = (part: number) => { const p = Math.min(1, Math.max(0, part)); if (player.duration) { player.currentTime = p * player.duration; setProgress(p); } };
  // Um toque pausa ou retoma; dois toques seguidos curtem.
  function press() {
    if (tap.current) {
      clearTimeout(tap.current);
      tap.current = undefined;
      return onDoubleTap();
    }
    tap.current = setTimeout(() => { tap.current = undefined; toggle(); }, DOUBLE_TAP_MS);
  }
  return (
    <>
      <VideoView player={player} style={[StyleSheet.absoluteFill, { backgroundColor: "#000" }]} contentFit={portrait ? "cover" : "contain"} nativeControls={false} accessibilityLabel={title} />
      <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? "Pausar vídeo" : "Retomar vídeo"} onPress={press} style={StyleSheet.absoluteFill} />
      {paused && !isPlaying ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, st.center]}><View style={[st.center, { width: 76, height: 76, borderRadius: 38, backgroundColor: "#0009" }]}><Icon name="play" size={36} color="#fff" fill="#fff" /></View></View> : null}
      <View accessible accessibilityRole="adjustable" accessibilityLabel="Posição do vídeo" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(e) => seek(progress + (e.nativeEvent.actionName === "increment" ? 0.05 : -0.05))}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false} onResponderGrant={(e) => seek(e.nativeEvent.pageX / width)} onResponderMove={(e) => seek(e.nativeEvent.pageX / width)}
        style={{ position: "absolute", left: 0, right: 0, bottom, height: 24, justifyContent: "center", zIndex: 5 }}>
        <View style={{ height: 3, backgroundColor: "#fffdfb45" }}><View style={{ height: 3, width: `${progress * 100}%`, backgroundColor: colors.cream }} /></View>
      </View>
    </>
  );
}

/** Vídeo do dia em tela cheia. `embedded` é a etapa do devocional: inicia sozinho e sem cabeçalho. */
export function VideoStage({ video, date, embedded = false, active = true }: { video: VideoContent; date: string; embedded?: boolean; active?: boolean }) {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const { source, title } = video;
  const [playing, setPlaying] = useState(embedded);
  const [failed, setFailed] = useState(false);
  const [social, setSocial] = useState(video.social);
  const [sheet, setSheet] = useState(false);
  const [burst] = useState(() => new Animated.Value(0));
  const busy = useRef(false);
  const live = active && focused;
  const base = insets.bottom + (embedded ? 66 : 0);

  async function update(kind: "liked" | "saved", value: boolean) {
    if (busy.current) return;
    busy.current = true;
    const before = social;
    setSocial((c) => ({ ...c, [kind]: value, likes: kind === "liked" ? Math.max(0, c.likes + (value ? 1 : -1)) : c.likes }));
    try {
      const result = await api<Partial<typeof social>>(`/api/video-social/${kind === "liked" ? "like" : "save"}`, "PUT", { date, [kind]: value });
      if (kind === "liked") setSocial((c) => ({ ...c, liked: result.liked ?? value, likes: result.likes ?? c.likes }));
      else toast(value ? "Vídeo salvo. Veja em Perfil, Vídeos salvos." : "Removido dos vídeos salvos.");
    } catch {
      setSocial((c) => ({ ...c, liked: before.liked, likes: before.likes, saved: before.saved }));
      toast(`Não foi possível ${kind === "liked" ? "curtir" : "salvar"} agora. Tente novamente.`);
    } finally {
      busy.current = false;
    }
  }
  function doubleTap() {
    burst.setValue(0);
    Animated.timing(burst, { toValue: 1, duration: 750, useNativeDriver: true }).start(() => burst.setValue(0));
    if (!social.liked) void update("liked", true);
  }
  const share = () => Share.share({ title, message: `${title} · Andando com a Bíblia\n${API_URL}/video?data=${date}` }).catch(() => toast("Não foi possível compartilhar."));
  const act = (icon: IconName, label: string, onPress: () => void, o: { count?: number; on?: boolean; color?: string } = {}) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: o.on }} onPress={onPress} style={({ pressed }) => ({ alignItems: "center", gap: 2, minWidth: 52, minHeight: 52, paddingVertical: 6, transform: [{ scale: pressed ? 0.9 : 1 }] })}>
      <Icon name={icon} size={31} stroke={1.9} color={o.on ? (o.color ?? "#fff") : "#fff"} fill={o.on ? (o.color ?? "#fff") : "none"} />
      {o.count !== undefined ? <T size={12} weight="700" color="#fff" style={shadow}>{compact(o.count)}</T> : null}
    </Pressable>
  );

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: "#000", overflow: "hidden" }]}>
      {playing && source.kind === "local" ? <LocalVideo id={source.id} title={title} active={live} bottom={base} onDoubleTap={doubleTap} onError={() => { setPlaying(false); setFailed(true); }} />
        : playing && live ? <YouTube id={source.id} title={title} />
        : <><VideoPlaceholder />{playing ? null : <View style={[StyleSheet.absoluteFill, st.center, { gap: 14 }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Reproduzir ${title}`} onPress={() => { setFailed(false); setPlaying(true); }} style={[st.center, { width: 74, height: 74, borderRadius: 37, backgroundColor: colors.orange, paddingLeft: 4 }]}><Icon name="play" size={28} /></Pressable>
            <T size={14} weight="700" color={colors.cream} accessibilityRole={failed ? "alert" : undefined} style={{ textAlign: "center", paddingHorizontal: 24 }}>{failed ? "Não foi possível carregar. Toque para tentar novamente." : "Toque para assistir"}</T>
          </View>}</>}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st.center, { opacity: burst.interpolate({ inputRange: [0, 0.22, 0.65, 1], outputRange: [0, 1, 1, 0] }), transform: reduced ? [] : [{ scale: burst.interpolate({ inputRange: [0, 0.22, 0.65, 1], outputRange: [0.4, 1.08, 1, 1.25] }) }] }]}><Icon name="heart" size={120} color={LIKE} fill={LIKE} /></Animated.View>

      {embedded ? null : (
        <LinearGradient pointerEvents="box-none" colors={["#000a", "#0000"]} style={{ position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 12 + insets.top, paddingHorizontal: 14, paddingBottom: 34 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar vídeo e voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={[st.center, { width: 44, height: 44, borderRadius: 22, backgroundColor: "#0006" }]}><Icon name="close" color="#fff" /></Pressable>
          <T size={10} weight="700" color="#ffd9bd" style={[shadow, { letterSpacing: 1.1 }]}>ANDANDO COM A BÍBLIA</T>
        </LinearGradient>
      )}
      <LinearGradient pointerEvents="box-none" colors={["#0000", "#000c"]} style={{ position: "absolute", left: 0, right: 0, bottom: embedded ? base : 0, paddingTop: 56, paddingLeft: 16, paddingRight: 76, paddingBottom: 22 + (embedded ? 0 : insets.bottom), gap: 6 }}>
        <T size={12} color="#ffe3cf" style={shadow}>{longDateWithWeekday(date)}</T>
        <T h size={21} color={colors.cream} numberOfLines={3} style={shadow}>{title}</T>
        {source.kind === "youtube" ? <T size={13} color="#f0e8e0" style={shadow}>Não conseguiu assistir? <T size={13} color="#fff" accessibilityRole="link" onPress={() => void Linking.openURL(`https://www.youtube.com/watch?v=${source.id}`)} style={{ textDecorationLine: "underline" }}>Abrir direto no YouTube</T>.</T>
          : failed ? <T size={13} color="#f0e8e0" style={shadow}>Não foi possível carregar o vídeo. Verifique sua conexão e tente novamente.</T> : null}
      </LinearGradient>
      <View style={{ position: "absolute", right: 6, bottom: insets.bottom + (embedded ? 88 : source.kind === "youtube" ? 14 : 30), gap: 12, alignItems: "center" }}>
        {act("heart", social.liked ? "Descurtir" : "Curtir", () => void update("liked", !social.liked), { count: social.likes, on: social.liked, color: LIKE })}
        {act("comment", `Comentários (${social.comments})`, () => setSheet(true), { count: social.comments })}
        {act("share", "Compartilhar", () => void share())}
        {act("save", social.saved ? "Remover dos salvos" : "Salvar vídeo", () => void update("saved", !social.saved), { on: social.saved })}
      </View>
      <VideoComments date={date} open={sheet} onClose={() => setSheet(false)} onTotal={(comments) => setSocial((c) => ({ ...c, comments }))} />
    </View>
  );
}

const st = StyleSheet.create({ center: { alignItems: "center", justifyContent: "center" } });
