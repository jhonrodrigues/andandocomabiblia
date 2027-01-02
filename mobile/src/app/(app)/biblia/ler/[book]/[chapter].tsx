import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Linking, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance, type ViewInstance } from "react-native";
import { DayCelebration } from "@/components/DayCelebration";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { useToast } from "@/components/toast";
import { Actions, Btn, Empty, FormError, Input, PageHead, Pending, Round, Select, Sheet, Status, T } from "@/components/ui";
import { VerseNote } from "@/components/VerseNote";
import { VerseArt } from "@/components/VerseArt";
import { api, useAction, useApi } from "@/lib/api";
import { cachedChapter, loadChapter, type ChapterText } from "@/lib/chapters";
import { addDays, longDate } from "@/lib/dates";
import { useReducedMotion } from "@/lib/motion";
import { chapterSwipe, formatVerseRanges, neighbor, nextPlanDay, pickEdition, planDayFor, planStep, type Book, type Edition, type Plan, type Ref } from "@/lib/reading";
import { syncReminders } from "@/lib/reminders";
import { colors } from "@/lib/theme";

const COLORS = { amber: ["Âmbar", "#e8a33d"], moss: ["Verde", "#588157"], sky: ["Azul", "#60a5fa"], rose: ["Rosa", "#f472b6"], violet: ["Roxo", "#a78bfa"] } as const;
type Color = keyof typeof COLORS;
const HINT = "acb_reader_swipe_hint";
interface Saved { id: string; verse: number; note: string | null }

interface Props {
  target: Ref; verse: number | null; edition: Edition; editions: Edition[]; books: Book[];
  plan: Plan | null; date?: string; free: boolean; fontSize: number; changeFont: (delta: number) => void;
  open: (next: Ref, options?: { edition?: string; date?: string; free?: boolean; verse?: number }) => void;
}

/** Os parâmetros mudam na mesma tela: trocar de capítulo não empilha telas e mantém a fonte escolhida. */
export default function Reader() {
  const params = useLocalSearchParams<{ book: string; chapter: string; ed?: string; dia?: string; modo?: string; versiculo?: string }>();
  const books = useApi<{ books: Book[] }>("/api/bible/books");
  const editions = useApi<{ editions: Edition[] }>("/api/bible/editions");
  const pref = useApi<{ editionCode: string | null; fontSize: number }>("/api/reader/preferences");
  const plan = useApi<Plan>("/api/plan");
  const [size, setSize] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sources = [books, editions, pref];

  const bookId = Number(params.book);
  const chapter = Number(params.chapter);
  const book = books.data?.books.find((b) => b.id === bookId);
  if (!books.data || !editions.data || !pref.data) return <Screen top={false}><Pending error={sources.find((s) => s.error)?.error ?? null} retry={() => sources.forEach((s) => void s.reload())} /></Screen>;
  const edition = pickEdition(editions.data.editions, params.ed, pref.data.editionCode);
  if (!book || !(chapter >= 1 && chapter <= book.chapters)) return <Screen><PageHead title="Capítulo não encontrado" back="/biblia" /><Empty>Escolha o livro e o capítulo em “Explorar a Bíblia”.</Empty></Screen>;
  if (!edition) return <Screen><PageHead title={`${book.name} ${chapter}`} detail="Leitor da Bíblia" back="/biblia" /><Empty>Nenhuma edição da Bíblia está ativa no momento. Avise a equipe da campanha.</Empty></Screen>;

  const fontSize = size ?? pref.data.fontSize ?? 18;
  const changeFont = (delta: number) => {
    const next = Math.min(30, Math.max(16, fontSize + delta));
    setSize(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void api("/api/reader/preferences", "PUT", { fontSize: next }).catch(() => undefined), 400);
  };
  const free = params.modo === "livre";
  const open: Props["open"] = (next, o) => {
    if (o?.edition) void api("/api/reader/preferences", "PUT", { editionCode: o.edition }).catch(() => undefined);
    router.setParams({ book: String(next.bookId), chapter: String(next.chapter), ed: o?.edition ?? edition.code, dia: o?.date ?? (o?.free ? undefined : params.dia), modo: o?.free ? "livre" : params.modo, versiculo: o?.verse ? String(o.verse) : undefined });
  };
  return <ChapterView key={`${edition.code}:${bookId}:${chapter}`} target={{ bookId, chapter }} verse={Number(params.versiculo) || null} edition={edition} editions={editions.data.editions} books={books.data.books} plan={plan.data} date={params.dia} free={free} fontSize={fontSize} changeFont={changeFont} open={open} />;
}

function ChapterView({ target, verse, edition, editions, books, plan, date, free, fontSize, changeFont, open }: Props) {
  const { bookId, chapter } = target;
  const toast = useToast();
  const { height: windowHeight } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [text, setText] = useState<ChapterText | null>(() => cachedChapter(edition.code, bookId, chapter));
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const query = `?bookId=${bookId}&chapter=${chapter}`;
  const highlightApi = useApi<{ highlights: { verse: number; color: Color }[] }>(`/api/reader/highlights${query}`);
  const savedApi = useApi<{ saved: Saved[] }>(`/api/reader/saved${query}`);
  const planApi = useApi<Plan>("/api/plan");
  const day = planDayFor((planApi.data ?? plan)?.days ?? [], target, { date, free });
  const index = day?.chapters.findIndex((c) => c.bookId === bookId && c.chapter === chapter) ?? -1;
  const planKnown = !!(planApi.data ?? plan);
  // Enquanto o plano carrega, a tela já é a do plano; se o dia não tiver o capítulo, vira leitura da Bíblia.
  const planMode = !free && !!date && (!planKnown || !!day);
  const read = !!day?.chapters[index].read;
  const nextDay = day && nextPlanDay((planApi.data ?? plan)!.days, day.date);
  const nextDayStart = nextDay?.chapters.find((c) => !c.read);
  const [celebrating, setCelebrating] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [showColors, setShowColors] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [comparison, setComparison] = useState<Record<string, { status: "loading" } | { status: "error" } | { status: "ready"; data: ChapterText }>>({});
  const [note, setNote] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const { busy, error, setError, run } = useAction();

  const name = books.find((b) => b.id === bookId)!.name;
  const highlights = new Map(highlightApi.data?.highlights.map((h) => [h.verse, h.color]));
  const saved = new Map(savedApi.data?.saved.map((s) => [s.verse, s]));
  const verses = text?.verses ?? [];
  const picked = verses.filter((v) => selected.has(v.number));
  const numbers = picked.map((v) => v.number);
  const allSaved = picked.length > 0 && picked.every((v) => saved.has(v.number));
  const reference = `${name} ${chapter}:${formatVerseRanges(numbers)} (${edition.code})`;

  const loadComparison = (code: string) => {
    setComparison((current) => ({ ...current, [code]: { status: "loading" } }));
    void loadChapter(code, bookId, chapter).then(
      (data) => setComparison((current) => ({ ...current, [code]: { status: "ready", data } })),
      () => setComparison((current) => ({ ...current, [code]: { status: "error" } })),
    );
  };
  const openComparison = () => {
    setComparison({});
    setComparing(true);
    for (const other of editions) if (other.code !== edition.code) loadComparison(other.code);
  };

  useEffect(() => {
    let cancelled = false;
    loadChapter(edition.code, bookId, chapter).then((data) => { if (!cancelled) setText(data); }, (e: Error) => { if (!cancelled) setLoadError(e.message); });
    return () => { cancelled = true; };
  }, [edition.code, bookId, chapter, attempt]);

  // Retomada da Bíblia: gravada depois que o capítulo abriu. O plano não mexe nela.
  const keepPosition = !!text && !planMode;
  useEffect(() => {
    if (keepPosition) void api("/api/reader/position", "PUT", { bookId, chapter, editionCode: edition.code }).catch(() => undefined);
  }, [keepPosition, bookId, chapter, edition.code]);

  // No plano, anterior e próximo seguem a ordem do plano, de um dia para o outro; a sequência da Bíblia é só da leitura livre.
  const step = (dir: -1 | 1): (Ref & { date?: string }) | null => day ? planStep((planApi.data ?? plan)!.days, day.date, target, dir) : free || !date || planKnown ? neighbor(books, target, dir) : null;
  const previous = step(-1);
  const next = step(1);
  const nextInDay = next?.date === day?.date;
  const previousInDay = previous?.date === day?.date;
  const turn = (n: Ref & { date?: string }) => open(n, { date: n.date, free: !day });
  const [near, setNear] = useState<Record<"-1" | "1", ChapterText | null>>({ "-1": previous && cachedChapter(edition.code, previous.bookId, previous.chapter), "1": next && cachedChapter(edition.code, next.bookId, next.chapter) });
  useEffect(() => {
    if (!text) return;
    let cancelled = false;
    for (const [dir, book, number] of [[-1, previous?.bookId, previous?.chapter], [1, next?.bookId, next?.chapter]] as const) {
      if (book && number) loadChapter(edition.code, book, number).then((data) => { if (!cancelled) setNear((c) => ({ ...c, [dir]: data })); }, () => undefined);
    }
    return () => { cancelled = true; };
  }, [text, previous?.bookId, previous?.chapter, next?.bookId, next?.chapter, edition.code]);

  useEffect(() => { void AsyncStorage.getItem(HINT).then((seen) => setHint(!seen)); }, []);

  // ───── Deslize entre capítulos ─────
  const [x] = useState(() => new Animated.Value(0));
  const [preview, setPreview] = useState<{ top: number; height: number } | null>(null);
  const width = useRef(0);
  const articleTop = useRef(0);
  const scrollY = useRef(0);
  const settling = useRef(false);
  const latest = useRef({ previous, next, turn, enabled: true, reduced, windowHeight });
  useEffect(() => { latest.current = { previous, next, turn, enabled: !!text && picked.length === 0, reduced, windowHeight }; });
  const [pan] = useState(() => {
    const to = (dx: number) => (dx < 0 ? latest.current.next : latest.current.previous);
    const reset = () => Animated.timing(x, { toValue: 0, duration: 220, useNativeDriver: true }).start(({ finished }) => { if (finished) setPreview(null); });
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => latest.current.enabled && !settling.current && g.numberActiveTouches === 1 && Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5 && !!to(g.dx),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => setPreview({ top: Math.max(0, scrollY.current - articleTop.current), height: latest.current.windowHeight }),
      onPanResponderMove: (_, g) => { if (!latest.current.reduced) x.setValue(to(g.dx) ? g.dx : 0); },
      onPanResponderTerminate: reset,
      onPanResponderRelease: (_, g) => {
        const dir = chapterSwipe(g);
        const destination = dir && to(g.dx);
        if (!destination) return reset();
        settling.current = true;
        Animated.timing(x, { toValue: -dir * width.current, duration: latest.current.reduced ? 0 : 220, useNativeDriver: true }).start(() => latest.current.turn(destination));
      },
    });
  });

  // ───── Abrir direto em um versículo ─────
  const scroll = useRef<ScrollViewInstance>(null);
  const anchor = useRef<ViewInstance>(null);
  const jumped = useRef(false);
  const jump = () => {
    if (jumped.current) return;
    jumped.current = true;
    requestAnimationFrame(() => anchor.current?.measureInWindow((_, y) => scroll.current?.scrollTo({ y: Math.max(0, scrollY.current + y - windowHeight / 3), animated: false })));
  };

  const clear = () => { setSelected(new Set()); setShowColors(false); setShowMore(false); };
  const toggle = (n: number) => {
    setShowMore(false);
    const copy = new Set(selected);
    if (!copy.delete(n)) copy.add(n);
    if (!copy.size) setShowColors(false);
    setError("");
    setSelected(copy);
  };
  const paint = (color: Color | null) => run(async () => {
    await api("/api/reader/highlights", color ? "PUT" : "DELETE", { bookId, chapter, verses: numbers, ...(color && { color }) });
    await highlightApi.reload();
    clear();
    toast(color ? `Destaque ${COLORS[color][0].toLowerCase()} aplicado.` : "Destaque removido.");
  });
  const save = () => run(async () => {
    try {
      await Promise.all(picked.map((v) => api("/api/reader/saved", "POST", { bookId, chapter, verse: v.number, editionCode: edition.code, verseText: v.text, note: note?.trim() || null })));
    } finally {
      await savedApi.reload();
    }
    setNote(null);
    clear();
    toast(picked.length > 1 ? "Versículos salvos." : "Versículo salvo.");
  });
  const unsave = () => run(async () => {
    try {
      await Promise.all(picked.map((v) => api(`/api/reader/saved/${saved.get(v.number)!.id}`, "DELETE")));
    } finally {
      await savedApi.reload();
    }
    clear();
    toast("Removido dos salvos.");
  });
  const copy = async () => {
    const ok = await Clipboard.setStringAsync(`“${picked.map((v) => v.text).join(" ")}” — ${reference}`).catch(() => false);
    if (ok) clear();
    toast(ok ? "Versículo copiado com a referência." : "Não foi possível copiar.");
  };
  const toggleRead = () => run(async () => {
    if (!day) return;
    const r = await api<{ day: { complete: boolean } }>("/api/progress", read ? "DELETE" : "PUT", { date: day.date, bookId, chapter });
    const finished = !read && r.day.complete;
    await planApi.reload();
    setCelebrating(finished);
    toast(read ? "Marcação removida." : finished ? "Leitura do dia concluída!" : "Capítulo marcado como lido.");
    void syncReminders();
  });

  const verseText = (v: { number: number; text: string }) => <><T size={fontSize * 0.7} weight="700" color={colors.verseNumber} style={{ lineHeight: fontSize * 1.55 }}>{v.number}  </T>{v.text}</>;
  const peek = (dir: -1 | 1, n: Ref | null) => n && preview ? (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[st.article, { position: "absolute", top: preview.top, height: preview.height, width: "100%", left: dir < 0 ? "-100%" : "100%", overflow: "hidden" }]}>
      <T h size={23} style={{ marginBottom: 18 }}>{books.find((b) => b.id === n.bookId)?.name} {n.chapter}</T>
      {near[`${dir}`]?.verses.slice(0, 40).map((v) => <T key={v.number} size={fontSize} style={{ lineHeight: fontSize * 1.55, marginBottom: 7 }}>{verseText(v)}</T>) ?? <T size={14} color={colors.slate}>Carregando capítulo…</T>}
    </View>
  ) : null;

  const bar = picked.length ? (
    <View style={st.bar}>
      <View style={[st.barRow, { justifyContent: "space-between", flexWrap: "nowrap" }]}><T size={14} weight="700" color={colors.cream} accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>{name} {chapter}:{formatVerseRanges(numbers)} · {edition.code}</T><Pressable accessibilityRole="button" accessibilityLabel="Limpar seleção" onPress={clear} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name="close" color={colors.cream} /></Pressable></View>
      <View style={st.barRow}>
        <Btn small selected={showColors} onPress={() => { setShowColors(!showColors); setShowMore(false); }}>Destacar</Btn>
        <Btn small kind="secondary" onPress={() => void copy()}>Copiar</Btn>
        <Btn small kind="secondary" selected={showMore} label={`Mais ações: compartilhar, comparar versões e ${allSaved ? "editar nota" : "salvar nota"}`} onPress={() => { setShowMore(!showMore); setShowColors(false); }}>Mais ações</Btn>
      </View>
      <T size={13} color={colors.cream}>Compartilhar, comparar versões e {allSaved ? "editar nota" : "salvar nota"}</T>
      {showMore ? <View style={{ gap: 6 }}>
        <Btn small kind="secondary" disabled={busy} onPress={() => void run(async () => {
          await Promise.all(picked.map((v) => api("/api/momento/verses", "POST", { bookId, chapter, verse: v.number, editionCode: edition.code, verseText: v.text })));
          clear(); router.push({ pathname: "/momento", params: { hoje: "1" } });
        })}>Adicionar ao Meu Momento</Btn>
        <Btn small kind="secondary" icon="book" onPress={openComparison}>Comparar versões</Btn>
        <Btn small kind="secondary" icon="share" onPress={() => setSharing(true)}>Compartilhar</Btn>
        <Btn small kind="secondary" icon="save" disabled={busy || !savedApi.data} onPress={() => { setError(""); setNote(picked.length === 1 ? (saved.get(numbers[0])?.note ?? "") : ""); }}>{allSaved ? "Editar nota" : "Salvar nota"}</Btn>
        {allSaved ? <Btn small kind="secondary" disabled={busy} onPress={() => void unsave()}>Remover dos salvos</Btn> : null}
      </View> : null}
      {showColors ? (
        <View style={st.barRow}>
          {(Object.keys(COLORS) as Color[]).map((c) => {
            const on = numbers.every((n) => highlights.get(n) === c);
            return <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Destacar em ${COLORS[c][0]}`} accessibilityState={{ selected: on, disabled: busy }} disabled={busy} hitSlop={4} onPress={() => void paint(c)} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: on ? 4 : 2, borderColor: on ? colors.peach : colors.cream, backgroundColor: COLORS[c][1] }} />;
          })}
          {numbers.some((n) => highlights.has(n)) ? <Btn small kind="secondary" disabled={busy} onPress={() => void paint(null)}>Remover destaque</Btn> : null}
        </View>
      ) : null}
      {error && note === null ? <T size={14} weight="700" color={colors.label} accessibilityRole="alert">{error}</T> : null}
    </View>
  ) : null;

  return (
    <>
    <Screen top={false} overlay={bar} scrollRef={scroll} scrollEventThrottle={32} onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <Round icon="back" label="Voltar" size={40} onPress={() => router.dismissTo(planMode ? `/leitura/${date}` : "/biblia")} />
        <View style={{ flex: 1 }}><T h size={23}>{name} {chapter}</T><T size={12} color={colors.slate}>{planMode ? `Plano · ${longDate(date)}` : "Bíblia"}</T></View>
        <Round text="A−" label="Diminuir fonte" size={40} disabled={fontSize <= 16} onPress={() => changeFont(-2)} />
        <Round text="A+" label="Aumentar fonte" size={40} disabled={fontSize >= 30} onPress={() => changeFont(2)} />
      </View>
      <View style={{ flexDirection: "row", gap: 9, marginBottom: 12 }}>
        <View style={{ flex: 0.8 }}><Select label="Edição" value={edition.code} options={editions.map((e) => ({ value: e.code, label: `${e.code} · ${e.name}`, short: e.code }))} onChange={(code) => open(target, { edition: code })} /></View>
        {/* No plano, quem escolhe os capítulos é o dia; livro e capítulo livres ficam na Bíblia. */}
        {planMode ? null : <><View style={{ flex: 1.35 }}><Select label="Livro" value={bookId} options={books.map((b) => ({ value: b.id, label: b.name }))} onChange={(id) => open({ bookId: id, chapter: 1 })} /></View>
        <View style={{ flex: 0.8 }}><Select label="Capítulo" value={chapter} options={Array.from({ length: books.find((b) => b.id === bookId)!.chapters }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} onChange={(c) => open({ bookId, chapter: c })} /></View></>}
      </View>
      {hint ? <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}><T size={12} color={colors.slate}>Deslize para mudar de capítulo.</T><T size={12} weight="700" accessibilityRole="button" suppressHighlighting onPress={() => { setHint(false); void AsyncStorage.setItem(HINT, "1"); }} style={{ padding: 8, textDecorationLine: "underline" }}>Entendi</T></View> : null}

      <Animated.View {...pan.panHandlers} onLayout={(e) => { width.current = e.nativeEvent.layout.width; articleTop.current = e.nativeEvent.layout.y; }} style={{ transform: [{ translateX: x }] }}>
        {peek(-1, previous)}
        <View style={st.article}>
          <T size={13} color={colors.slate} style={{ marginBottom: 8 }}>{edition.code} · {edition.name}</T>
          {text?.source.simulated ? <Status>Texto de teste local: este capítulo NÃO vem da API bíblica real.</Status> : null}
          {text ? (
            <View style={{ gap: 2 }}>
              {verses.map((v) => {
                const mark = saved.get(v.number);
                const color = highlights.get(v.number);
                const on = selected.has(v.number);
                const here = v.number === verse;
                return (
                  <View key={v.number} ref={here ? anchor : undefined} onLayout={here ? jump : undefined}>
                    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${v.number}. ${v.text}${mark ? " (salvo)" : ""}${color ? ` (destaque ${COLORS[color][0]})` : ""}`} onPress={() => toggle(v.number)}
                      style={{ paddingVertical: 4, paddingHorizontal: 3, borderRadius: 10, borderWidth: 2, borderColor: on ? colors.navy : here ? colors.orange : "transparent", backgroundColor: color ? `${COLORS[color][1]}59` : "transparent" }}>
                      <T size={fontSize} style={{ lineHeight: fontSize * 1.55 }}>{verseText(v)}{mark ? <View style={{ paddingLeft: 6 }}><Icon name="save" size={14} color={colors.orange} /></View> : null}</T>
                    </Pressable>
                    {mark?.note ? <VerseNote indent={22}>{mark.note}</VerseNote> : null}
                  </View>
                );
              })}
              {text.copyright ? <T size={12} color={colors.slate} style={{ marginTop: 16 }}>{text.copyright} Texto fornecido por <T size={12} color={colors.slate} accessibilityRole="link" onPress={() => void Linking.openURL("https://api.bible")} style={{ textDecorationLine: "underline" }}>API.Bible</T>.</T> : null}
            </View>
          ) : loadError ? (
            <View style={{ gap: 10 }}><Empty>{loadError}</Empty><Btn onPress={() => { setLoadError(""); setAttempt((n) => n + 1); }}>Tentar novamente</Btn></View>
          ) : <View accessible accessibilityLabel="Carregando capítulo">{[92, 100, 84, 96, 70].map((w) => <View key={w} style={{ width: `${w}%`, height: 18, marginVertical: 10, borderRadius: 9, backgroundColor: colors.track }} />)}</View>}
        </View>
        {peek(1, next)}
      </Animated.View>

      {planMode ? <View style={{ marginTop: 19 }}>
        <Actions style={{ marginTop: 0 }}>
          <Btn icon="check" disabled={busy || !text || !day} onPress={() => void toggleRead()}>{read ? "Desmarcar capítulo" : "Marcar como lido"}</Btn>
          {day ? <Btn kind="secondary" onPress={() => router.dismissTo(`/leitura/${day.date}`)}>Voltar à lista do dia</Btn> : null}
          {day && read && !day.complete && next && nextInDay ? <Btn kind="inverse" iconRight="arrow" onPress={() => turn(next)}>Ler próximo capítulo do dia</Btn> : null}
          {day?.complete && nextDay && nextDayStart ? <Btn kind="inverse" iconRight="arrow" onPress={() => open(nextDayStart, { date: nextDay.date })}>{nextDay.date === addDays((planApi.data ?? plan)!.today, 1) ? "Adiantar leitura de amanhã" : "Ler próximo dia do plano"}</Btn> : null}
        </Actions>
        {day ? <Status>{`${read ? "Capítulo lido." : "Capítulo ainda não marcado."} ${day.done} de ${day.total} capítulos do dia${day.complete ? " · dia concluído." : "."}`}</Status> : planApi.error ? <Status error>{planApi.error}</Status> : null}
        {error && !picked.length ? <Status error>{error}</Status> : null}
      </View> : null}
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10, marginTop: 16 }}>
        {previous ? <Btn kind="secondary" icon="back" onPress={() => turn(previous)}>{previousInDay ? "Anterior" : "Dia anterior"}</Btn> : <View />}
        {next ? <Btn kind="secondary" iconRight="arrow" onPress={() => turn(next)}>{nextInDay ? "Próximo" : "Próximo dia"}</Btn> : null}
      </View>

      <Sheet open={note !== null} title="Salvar versículo" onClose={() => { setNote(null); setError(""); }}>
        <View style={{ padding: 11, borderRadius: 10, backgroundColor: colors.peach }}><T weight="700">{reference}</T></View>
        <Input label="Nota (opcional)" multiline maxLength={1000} value={note ?? ""} onChangeText={setNote} />
        <FormError>{error}</FormError>
        <Actions><Btn disabled={busy} onPress={() => void save()}>Salvar</Btn><Btn kind="secondary" onPress={() => { setNote(null); setError(""); }}>Cancelar</Btn></Actions>
      </Sheet>
      <Sheet open={comparing} title="Comparar versões" onClose={() => setComparing(false)} flush height="80%">
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 16 }}>
          <T weight="700">{name} {chapter}:{formatVerseRanges(numbers)}</T>
          {editions.map((other) => {
            const state = other.code === edition.code && text ? { status: "ready" as const, data: text } : comparison[other.code];
            return <View key={other.code} style={{ borderTopWidth: 1, borderColor: colors.line, paddingTop: 14, gap: 8 }}>
              <T weight="700">{other.code} · {other.name}{other.code === edition.code ? " · versão atual" : ""}</T>
              {!state || state.status === "loading" ? <T>Carregando versão…</T> : state.status === "error" ? <><T>Não foi possível carregar esta versão.</T><Btn small kind="secondary" onPress={() => loadComparison(other.code)}>Tentar novamente</Btn></> : <>
                {numbers.map((number) => <T key={number} style={{ lineHeight: 24 }}><T weight="700">{number} </T>{state.data.verses.find((v) => v.number === number)?.text ?? "Versículo indisponível nesta versão."}</T>)}
                {state.data.source.simulated ? <T size={12}>Texto de teste local.</T> : null}
                {other.code !== edition.code ? <Btn small kind="secondary" onPress={() => { setComparing(false); open(target, { edition: other.code, verse: numbers[0] }); }}>{`Ler em ${other.code}`}</Btn> : null}
              </>}
            </View>;
          })}
        </ScrollView>
      </Sheet>
      <Sheet open={sharing} title="Compartilhar versículos" onClose={() => setSharing(false)} flush height="80%">
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
          {sharing ? <VerseArt verse={{ title: `${name} ${chapter}:${formatVerseRanges(numbers)}`, edition: edition.code, body: picked.map((v) => v.text).join(" ") }} /> : null}
        </ScrollView>
      </Sheet>
    </Screen>
    {celebrating ? <DayCelebration reduced={reduced} /> : null}
    </>
  );
}

const st = StyleSheet.create({
  article: { borderWidth: 1, borderColor: colors.line, borderRadius: 17, backgroundColor: colors.cream, padding: 14 },
  bar: { backgroundColor: colors.navy, borderRadius: 17, paddingVertical: 12, paddingHorizontal: 14, gap: 10 },
  barRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
});
