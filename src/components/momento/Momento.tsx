"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { longDate } from "@/lib/dates";

type Verse = { id: string; reference: string; verseText: string };
type Entry = { date: string; body: string; reflection1: string; reflection2: string; reflection3: string; verses: Verse[] };
type Book = { id: number; name: string; chapters: number };
type Edition = { code: string; name: string };
type Chapter = { verses: { number: number; text: string }[] };
const blank = { body: "", reflection1: "", reflection2: "", reflection3: "" };
const prompts = ["O que Deus falou comigo?", "Como posso colocar em prática?", "Minha oração"] as const;

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error?.message ?? "Não foi possível concluir. Tente novamente.");
  return data as T;
}

export function Momento() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [today, setToday] = useState("");
  const [selected, setSelected] = useState("");
  const [form, setForm] = useState(blank);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [books, setBooks] = useState<Book[]>([]);
  const [editions, setEditions] = useState<Edition[]>([]);
  const [book, setBook] = useState(1);
  const [chapter, setChapter] = useState(1);
  const [edition, setEdition] = useState("");
  const [chapterText, setChapterText] = useState<Chapter | null>(null);
  const [verse, setVerse] = useState(0);
  const dirty = useRef(false);

  async function load() {
    try {
      const result = await request<{ entries: Entry[]; today: string }>("/api/momento");
      setEntries(result.entries); setToday(result.today); setSelected(result.today);
      const entry = result.entries.find((item) => item.date === result.today);
      setForm(entry ? { body: entry.body, reflection1: entry.reflection1, reflection2: entry.reflection2, reflection3: entry.reflection3 } : blank);
      setVerses(entry?.verses ?? []); setError("");
    } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => { void Promise.resolve().then(load); }, []);
  function open(date: string) {
    if (date === selected) return;
    if (dirty.current && !window.confirm("Descartar as alterações não salvas?")) return;
    dirty.current = false;
    const entry = entries?.find((item) => item.date === date);
    setSelected(date); setForm(entry ? { body: entry.body, reflection1: entry.reflection1, reflection2: entry.reflection2, reflection3: entry.reflection3 } : blank); setVerses(entry?.verses ?? []); setError(""); setMessage("");
  }
  async function act(action: () => Promise<void>) {
    setBusy(true); setError(""); setMessage("");
    try { await action(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function picker() {
    const [b, e] = await Promise.all([request<{ books: Book[] }>("/api/bible/books"), request<{ editions: Edition[] }>("/api/bible/editions")]);
    setBooks(b.books); setEditions(e.editions); setEdition(e.editions[0]?.code ?? "");
    if (!e.editions.length) throw new Error("Nenhuma edição está disponível.");
  }
  return <>
    <header className="page-head"><Link href="/biblia">Voltar à Bíblia</Link><h1>Meu Momento</h1><p>Um espaço só seu para guardar o que Deus fala ao seu coração.</p></header>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {!entries ? <button className="btn secondary" onClick={() => void load()}>Tentar carregar</button> : <>
      <div className="actions"><button className="btn primary" onClick={() => open(today)}>Momento de hoje</button></div>
      <section className="panel space"><h2 className="heading">{selected ? longDate(selected) : "Hoje"}</h2>
        {selected !== today ? <p>Registro anterior · somente leitura</p> : null}
        <label className="field">Meu registro<textarea value={form.body} readOnly={selected !== today || busy} maxLength={10000} onChange={(e) => { dirty.current = true; setForm({ ...form, body: e.target.value }); }} /></label>
        {prompts.map((prompt, index) => { const key = `reflection${index + 1}` as "reflection1" | "reflection2" | "reflection3"; return <label className="field" key={key}>{prompt} (opcional)<textarea value={form[key]} readOnly={selected !== today || busy} maxLength={10000} onChange={(e) => { dirty.current = true; setForm({ ...form, [key]: e.target.value }); }} /></label>; })}
        {selected === today ? <div className="actions"><button className="btn primary" disabled={busy} onClick={() => void act(async () => { const result = await request<{ entry: Entry }>("/api/momento", "PUT", { ...form, date: selected }); dirty.current = false; setEntries((old) => [...(Object.values(form).some((value) => value.trim()) || result.entry.verses.length ? [result.entry] : []), ...(old ?? []).filter((item) => item.date !== result.entry.date)]); setMessage("Registro salvo."); })}>Salvar registro</button></div> : null}
        {message ? <p role="status">{message}</p> : null}
        <h3 className="heading space">Versículos</h3>
        {verses.length ? verses.map((item) => <blockquote key={item.id}><strong>{item.reference}</strong><p>{item.verseText}</p></blockquote>) : <p>Nenhum versículo adicionado.</p>}
        {selected === today ? <div className="space">
          {!books.length ? <button className="btn secondary" disabled={busy} onClick={() => void act(picker)}>Adicionar versículo</button> : <>
            <label className="field">Edição<select value={edition} onChange={(e) => { setEdition(e.target.value); setChapterText(null); }}>{editions.map((e) => <option key={e.code} value={e.code}>{e.code} · {e.name}</option>)}</select></label>
            <label className="field">Livro<select value={book} onChange={(e) => { setBook(Number(e.target.value)); setChapter(1); setChapterText(null); }}>{books.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
            <label className="field">Capítulo<select value={chapter} onChange={(e) => { setChapter(Number(e.target.value)); setChapterText(null); }}>{Array.from({ length: books.find((b) => b.id === book)?.chapters ?? 1 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</select></label>
            <div className="actions"><button className="btn secondary" disabled={busy} onClick={() => void act(async () => { const data = await request<Chapter>(`/api/bible/chapter?edition=${encodeURIComponent(edition)}&book=${book}&chapter=${chapter}`); setChapterText(data); setVerse(data.verses[0]?.number ?? 0); })}>Carregar versículos</button></div>
            {chapterText ? <><label className="field">Versículo<select value={verse} onChange={(e) => setVerse(Number(e.target.value))}>{chapterText.verses.map((v) => <option key={v.number} value={v.number}>{v.number} · {v.text}</option>)}</select></label><div className="actions"><button className="btn secondary" disabled={busy || !verse} onClick={() => void act(async () => { const v = chapterText.verses.find((item) => item.number === verse); if (!v) return; const result = await request<{ entry: Entry }>("/api/momento/verses", "POST", { bookId: book, chapter, verse, editionCode: edition, verseText: v.text }); setVerses(result.entry.verses); setEntries((old) => [result.entry, ...(old ?? []).filter((item) => item.date !== result.entry.date)]); setMessage("Versículo adicionado."); })}>Adicionar</button></div></> : null}
          </>}
        </div> : null}
      </section>
      <section className="space"><h2 className="heading">Histórico</h2>{entries.length ? <div className="stack">{entries.map((entry) => <button className="btn secondary" key={entry.date} onClick={() => open(entry.date)}>{longDate(entry.date)}</button>)}</div> : <p className="empty">Seus registros aparecerão aqui.</p>}</section>
    </>}
  </>;
}
