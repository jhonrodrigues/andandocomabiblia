import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Alert, View } from "react-native";
import { Screen } from "@/components/Screen";
import { Actions, Btn, Empty, FormError, Input, PageHead, Panel, Pending, Select, Stack, Status, T } from "@/components/ui";
import { api, useAction, useApi } from "@/lib/api";
import { longDate } from "@/lib/dates";
import type { Book, Edition } from "@/lib/reading";

type Verse = { id: string; reference: string; verseText: string };
type Entry = { date: string; title?: string; body: string; reflection1: string; reflection2: string; reflection3: string; verses: Verse[] };
type TextFields = Pick<Entry, "body" | "reflection1" | "reflection2" | "reflection3"> & { title: string };
type Chapter = { verses: { number: number; text: string }[] };
const blank: TextFields = { title: "", body: "", reflection1: "", reflection2: "", reflection3: "" };
const textFields = (entry?: Entry): TextFields => entry ? { title: entry.title ?? "", body: entry.body, reflection1: entry.reflection1, reflection2: entry.reflection2, reflection3: entry.reflection3 } : blank;
const fields = [["body", "Meu registro"], ["reflection1", "O que Deus falou comigo? (opcional)"], ["reflection2", "Como posso colocar em prática? (opcional)"], ["reflection3", "Minha oração (opcional)"]] as const;

export default function Momento() {
  const { hoje } = useLocalSearchParams<{ hoje?: string }>();
  const data = useApi<{ entries: Entry[]; today: string }>("/api/momento");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<TextFields>(blank);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [notice, setNotice] = useState("");
  const [books, setBooks] = useState<Book[]>([]);
  const [editions, setEditions] = useState<Edition[]>([]);
  const [book, setBook] = useState(1);
  const [chapter, setChapter] = useState(1);
  const [edition, setEdition] = useState("");
  const [chapterText, setChapterText] = useState<Chapter | null>(null);
  const [verse, setVerse] = useState(0);
  const dirty = useRef(false);
  const { busy, error, setError, run } = useAction();
  useEffect(() => {
    if (!data.data) return;
    setEntries(data.data.entries);
    if (dirty.current) return;
    const date = hoje === "1" ? data.data.today : "";
    setSelected(date);
    setEditing(false);
    const entry = data.data.entries.find((item) => item.date === date);
    setForm(textFields(entry));
    setVerses(entry?.verses ?? []);
  }, [data.data, hoje]);
  if (!data.data) return <Screen><Pending error={data.error} retry={() => void data.reload()} /></Screen>;
  const today = data.data.today;
  function open(date: string, edit = false) {
    if (dirty.current) {
      Alert.alert("Alterações não salvas", "Deseja descartar o que escreveu?", [{ text: "Continuar editando", style: "cancel" }, { text: "Descartar", style: "destructive", onPress: () => { dirty.current = false; open(date, edit); } }]);
      return;
    }
    const entry = entries.find((item) => item.date === date);
    setSelected(date); setEditing(edit); setForm(textFields(entry)); setVerses(entry?.verses ?? []); setError(""); setNotice("");
  }
  function update(entry: Entry) { setEntries((old) => [entry, ...old.filter((item) => item.date !== entry.date)]); }
  return <Screen>
    <PageHead title="Meu Momento" detail="Um espaço só seu para guardar o que Deus fala ao seu coração." back="/biblia" />
    {selected ? <Panel style={{ marginTop: 16 }}><T h size={24}>{longDate(selected)}</T>
      <Actions><Btn kind="secondary" disabled={busy} onPress={() => open("")}>Voltar ao histórico</Btn>{!editing ? <Btn kind="secondary" onPress={() => setEditing(true)}>Editar</Btn> : null}</Actions>
      <FormError>{error}</FormError>{notice ? <Status>{notice}</Status> : null}
      {verses.map((item) => <View key={item.id} style={{ marginTop: 16 }}><T size={18}>{item.verseText}</T><T weight="700">{item.reference}</T></View>)}
      {editing ? <>
        <Input label="Título (opcional)" maxLength={120} editable={!busy} value={form.title} onChangeText={(title) => { dirty.current = true; setForm((old) => ({ ...old, title })); }} />
        {fields.map(([key, label]) => <Input key={key} label={label} multiline maxLength={10000} editable={!busy} value={form[key]} onChangeText={(value) => { dirty.current = true; setForm((old) => ({ ...old, [key]: value })); }} />)}
        <Actions><Btn disabled={busy} onPress={() => void run(async () => { const result = await api<{ entry: Entry }>("/api/momento", "PUT", { ...form, date: selected }); dirty.current = false; setVerses(result.entry.verses); setEntries((old) => [...(Object.values(form).some((value) => value.trim()) || result.entry.verses.length ? [result.entry] : []), ...old.filter((item) => item.date !== result.entry.date)].sort((a, b) => b.date.localeCompare(a.date))); setEditing(false); setNotice("Registro salvo."); })}>Salvar registro</Btn><Btn kind="secondary" disabled={busy} onPress={() => open(selected)}>Cancelar</Btn></Actions>
      </> : <>{form.title.trim() ? <T h size={22} style={{ marginTop: 16 }}>{form.title.trim()}</T> : null}{[form.body, form.reflection1, form.reflection2, form.reflection3].filter((text) => text.trim()).map((text, index) => <T key={index} size={16} style={{ marginTop: 16, lineHeight: 26 }}>{text}</T>)}</>}
      {editing && selected === today ? <View style={{ marginTop: 12 }}>
        {!books.length ? <Btn kind="secondary" disabled={busy} onPress={() => void run(async () => {
          const [b, e] = await Promise.all([api<{ books: Book[] }>("/api/bible/books"), api<{ editions: Edition[] }>("/api/bible/editions")]);
          if (!e.editions.length) throw new Error("Nenhuma edição está disponível.");
          setBooks(b.books); setEditions(e.editions); setEdition(e.editions[0].code);
        })}>Adicionar versículo</Btn> : <>
          <Select label="Edição" value={edition} options={editions.map((e) => ({ value: e.code, label: `${e.code} · ${e.name}` }))} onChange={(value) => { setEdition(value); setChapterText(null); }} />
          <Select label="Livro" value={book} options={books.map((b) => ({ value: b.id, label: b.name }))} onChange={(value) => { setBook(value); setChapter(1); setChapterText(null); }} />
          <Select label="Capítulo" value={chapter} options={Array.from({ length: books.find((b) => b.id === book)?.chapters ?? 1 }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} onChange={(value) => { setChapter(value); setChapterText(null); }} />
          <Actions><Btn kind="secondary" disabled={busy} onPress={() => void run(async () => { const result = await api<Chapter>(`/api/bible/chapter?edition=${encodeURIComponent(edition)}&book=${book}&chapter=${chapter}`); setChapterText(result); setVerse(result.verses[0]?.number ?? 0); })}>Carregar versículos</Btn></Actions>
          {chapterText ? <><Select label="Versículo" value={verse} options={chapterText.verses.map((v) => ({ value: v.number, label: `${v.number} · ${v.text}` }))} onChange={setVerse} /><Actions><Btn kind="secondary" disabled={busy || !verse} onPress={() => void run(async () => { const v = chapterText.verses.find((item) => item.number === verse); if (!v) return; const result = await api<{ entry: Entry }>("/api/momento/verses", "POST", { bookId: book, chapter, verse, editionCode: edition, verseText: v.text }); setVerses(result.entry.verses); update(result.entry); setNotice("Versículo adicionado."); })}>Adicionar</Btn></Actions></> : null}
        </>}
      </View> : null}
    </Panel> : <>
    <T h size={24} style={{ marginTop: 20, marginBottom: 10 }}>Histórico</T>
    {!entries.some((entry) => entry.date === today) ? <Actions><Btn kind="secondary" onPress={() => open(today, true)}>Escrever hoje</Btn></Actions> : null}
    {entries.length ? <Stack>{entries.map((entry) => <Btn key={entry.date} kind="secondary" onPress={() => open(entry.date)}>{`${longDate(entry.date)}${entry.title ? ` - ${entry.title}` : ""}`}</Btn>)}</Stack> : <Empty>Seus registros aparecerão aqui.</Empty>}
    </>}
  </Screen>;
}
