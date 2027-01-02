import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import { useGlobalSearchParams, usePathname } from "expo-router";
import { useState, type ReactNode, type Ref } from "react";
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, type ScrollViewInstance, type ScrollViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApi } from "@/lib/api";
import { colors } from "@/lib/theme";
import { Icon, type IconName } from "./Icon";
import { go, openTab, Pending, Round, Status, T } from "./ui";

const LINKS: { href: string; label: string; icon: IconName; also: string[] }[] = [
  { href: "/", label: "Início", icon: "home", also: ["video", "devocional", "versiculo", "comunidade"] },
  { href: "/biblia", label: "Bíblia", icon: "book", also: [] },
  { href: "/momento", label: "Meu Momento", icon: "save", also: [] },
  { href: "/plano", label: "Planos", icon: "cal", also: ["leitura"] },
  { href: "/ebd", label: "EBD", icon: "ebd", also: [] },
  { href: "/perfil", label: "Perfil", icon: "user", also: ["jornada", "conquistas"] },
];

// No Android o desfoque é caro e instável: usa o fundo quase opaco, como o fallback do site.
const Glass = () => Platform.OS === "ios"
  ? <BlurView intensity={40} tint="light" style={[StyleSheet.absoluteFill, { backgroundColor: "#fffdfb8c" }]} />
  : <View style={[StyleSheet.absoluteFill, { backgroundColor: "#fffdfbf5" }]} />;

// O Image do React Native deixava a marca em branco no iPhone a partir da segunda tela; o do Expo usa outro carregador.
const Brand = () => <Image source={require("../../assets/marca.png")} style={{ width: 127, height: 40 }} contentFit="contain" accessibilityLabel="Andando com a Bíblia" />;

function TopBar() {
  const insets = useSafeAreaInsets();
  const { data } = useApi<{ user: { name: string } }>("/api/me");
  return (
    <View style={[st.top, { height: 66 + insets.top, paddingTop: insets.top }]}>
      <Glass />
      <Pressable accessibilityRole="link" accessibilityLabel="Andando com a Bíblia, início" onPress={() => openTab("/")}><Brand /></Pressable>
      <View style={{ flexDirection: "row", gap: 9 }}>
        <Round icon="bell" label="Lembretes" onPress={() => go("/perfil/lembretes")} />
        <Round text={data?.user.name.slice(0, 1).toUpperCase() ?? ""} label="Meu perfil" peach onPress={() => openTab("/perfil")} />
      </View>
    </View>
  );
}

function BottomNav() {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { dia, modo } = useGlobalSearchParams<{ dia?: string; modo?: string }>();
  // O leitor aberto por um dia do plano é Planos, não Bíblia.
  const first = path.startsWith("/biblia/ler/") && dia && modo !== "livre" ? "plano" : path.split("/")[1];
  return (
    <View style={[st.bottom, { paddingBottom: 6 + insets.bottom }]} accessibilityRole="tablist">
      <Glass />
      {LINKS.map((l) => {
        const on = l.href === `/${first}` || l.also.includes(first);
        return (
          <Pressable key={l.href} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { if (path !== l.href) openTab(l.href); }} style={[st.tab, on && { backgroundColor: colors.peach }]}>
            <Icon name={l.icon} size={21} /><T size={11} weight="600">{l.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Estrutura das telas do membro no celular: barra superior, conteúdo e navegação inferior. */
export function Screen({ children, refresh, overlay, top = true, scrollRef, ...scroll }: { children: ReactNode; refresh?: () => Promise<unknown>; overlay?: ReactNode; top?: boolean; scrollRef?: Ref<ScrollViewInstance> } & ScrollViewProps) {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const head = insets.top + (top ? 66 : 0);
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" scrollIndicatorInsets={{ top: head, bottom: 62 }} {...scroll}
          contentContainerStyle={{ paddingTop: head + (top ? 20 : 12), paddingHorizontal: top ? 15 : 12, paddingBottom: 95 + insets.bottom, width: "100%", maxWidth: 740, alignSelf: "center" }}
          refreshControl={refresh ? <RefreshControl refreshing={refreshing} progressViewOffset={head} tintColor={colors.orange} colors={[colors.orange]} onRefresh={() => { setRefreshing(true); void refresh().finally(() => setRefreshing(false)); }} /> : undefined}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
      {top ? <TopBar /> : null}
      {overlay ? <View pointerEvents="box-none" style={{ position: "absolute", left: 12, right: 12, bottom: 74 + insets.bottom }}>{overlay}</View> : null}
      <BottomNav />
    </View>
  );
}

/** Telas antes do login: marca no topo, sem navegação. */
export function PublicScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.paper }} behavior="padding">
      <View style={[st.publicTop, { height: 66 + insets.top, paddingTop: insets.top }]}><Brand /></View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 15, paddingBottom: 40 + insets.bottom, width: "100%", maxWidth: 640, alignSelf: "center" }}>{children}</ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  top: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 17, borderBottomWidth: 1, borderColor: colors.line, overflow: "hidden" },
  publicTop: { justifyContent: "center", paddingHorizontal: 17, borderBottomWidth: 1, borderColor: colors.line, backgroundColor: colors.cream },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 3, paddingTop: 5, paddingHorizontal: 8, borderTopWidth: 1, borderColor: colors.line, overflow: "hidden" },
  tab: { flex: 1, minHeight: 51, borderRadius: 13, alignItems: "center", justifyContent: "center", gap: 3 },
});

/** Tela alimentada por uma rota da API: carga, erro, atualização ao puxar e conteúdo. */
export function ApiScreen<T>({ source, children }: { source: { data: T | null; error: string | null; reload: () => Promise<void> }; children: (data: T) => ReactNode }) {
  const { data, error, reload } = source;
  return (
    <Screen refresh={reload}>
      {data ? <>{error ? <View style={{ marginBottom: 15 }}><Status error>{error}</Status></View> : null}{children(data)}</> : <Pending error={error} retry={() => void reload()} />}
    </Screen>
  );
}
