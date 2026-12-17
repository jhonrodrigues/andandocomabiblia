import { useState } from "react";
import { View } from "react-native";
import { Screen } from "@/components/Screen";
import { Btn, Empty, go, PageHead, Panel, Pending, Select } from "@/components/ui";
import { useApi } from "@/lib/api";
import { pickEdition, readerHref, type Book, type Edition } from "@/lib/reading";

export default function Explore() {
  const books = useApi<{ books: Book[] }>("/api/bible/books");
  const editions = useApi<{ editions: Edition[] }>("/api/bible/editions");
  const pref = useApi<{ editionCode: string | null }>("/api/reader/preferences");
  const [bookId, setBookId] = useState(1);
  const [chapter, setChapter] = useState(1);
  const [chosen, setChosen] = useState<string | null>(null);
  const sources = [books, editions, pref];
  const reload = () => Promise.all(sources.map((s) => s.reload()));

  function form() {
    if (!books.data || !editions.data || !pref.data) return <Pending error={sources.find((s) => s.error)?.error ?? null} retry={() => void reload()} />;
    const edition = pickEdition(editions.data.editions, chosen, pref.data.editionCode);
    if (!edition) return <Empty>Nenhuma edição está disponível no momento.</Empty>;
    const book = books.data.books.find((b) => b.id === bookId)!;
    return (
      <Panel>
        <Select label="Edição" value={edition.code} options={editions.data.editions.map((e) => ({ value: e.code, label: `${e.code} · ${e.name}` }))} onChange={setChosen} />
        <Select label="Livro" value={bookId} options={books.data.books.map((b) => ({ value: b.id, label: b.name }))} onChange={(v) => { setBookId(v); setChapter(1); }} />
        <Select label="Capítulo" value={chapter} options={Array.from({ length: book.chapters }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} onChange={setChapter} />
        <View style={{ marginTop: 18 }}><Btn icon="book" onPress={() => go(readerHref({ bookId, chapter, edition: edition.code, free: true }))}>Abrir capítulo</Btn></View>
      </Panel>
    );
  }
  return <Screen><PageHead title="Explorar a Bíblia" detail="Escolha o que deseja ler." back="/biblia" />{form()}</Screen>;
}
