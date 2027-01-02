"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { longDate } from "@/lib/dates";

type Verse = { id: string; reference: string; verseText: string };
type Entry = { date: string; title?: string; body: string; reflection1: string; reflection2: string; reflection3: string; verses: Verse[] };
type Book = { id: number; name: string; chapters: number };
type Edition = { code: string; name: string };
type Chapter = { verses: { number: number; text: string }[] };
const blank = { title: "", body: "", reflection1: "", reflection2: "", reflection3: "" };
const textFields = (entry?: Entry) => entry ? { title: entry.title ?? "", body: entry.body, reflection1: entry.reflection1, reflection2: entry.reflection2, reflection3: entry.reflection3 } : blank;
const prompts = ["O que Deus falou comigo?", "Como posso colocar em prática?", "Minha oração"] as const;

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error?.message ?? "Não foi possível concluir. Tente novamente.");
  return data as T;
}

export function Momento() {
  const direct = useSearchParams().get("hoje") === "1";
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [today, setToday] = useState("");
  const [selected, setSelected] = useState("");
  const [editing, setEditing] = useState(false);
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

  const load = useCallback(async () => {
    try {
      const result = await request<{ entries: Entry[]; today: string }>("/api/momento");
      setEntries(result.entries); setToday(result.today); setSelected(direct ? result.today : ""); setEditing(false);
      const entry = result.entries.find((item) => item.date === result.today);
      setForm(textFields(entry));
      setVerses(entry?.verses ?? []); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [direct]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  function open(date: string, edit = false) {
    if (dirty.current && !window.confirm("Descartar as alterações não salvas?")) return;
    dirty.current = false;
    const entry = entries?.find((item) => item.date === date);
    setSelected(date); setEditing(edit); setForm(textFields(entry)); setVerses(entry?.verses ?? []); setError(""); setMessage("");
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
      {selected ? <section className="panel space"><h2 className="heading">{longDate(selected)}</h2>
        <div className="actions"><button className="btn secondary" disabled={busy} onClick={() => open("")}>Voltar ao histórico</button>{!editing ? <button className="btn secondary" onClick={() => setEditing(true)}>Editar</button> : null}</div>
        {message ? <p role="status">{message}</p> : null}
        {verses.map((item) => <blockquote className="space" key={item.id}><p>{item.verseText}</p><cite>{item.reference}</cite></blockquote>)}
        {editing ? <>
          <label className="field">Título (opcional)<input value={form.title} readOnly={busy} maxLength={120} onChange={(e) => { dirty.current = true; setForm({ ...form, title: e.target.value }); }} /></label>
          <label className="field">Meu registro<textarea value={form.body} readOnly={busy} maxLength={10000} onChange={(e) => { dirty.current = true; setForm({ ...form, body: e.target.value }); }} /></label>
          {prompts.map((prompt, index) => { const key = `reflection${index + 1}` as "reflection1" | "reflection2" | "reflection3"; return <label className="field" key={key}>{prompt} (opcional)<textarea value={form[key]} readOnly={busy} maxLength={10000} onChange={(e) => { dirty.current = true; setForm({ ...form, [key]: e.target.value }); }} /></label>; })}
          <div className="actions"><button className="btn primary" disabled={busy} onClick={() => void act(async () => { const result = await request<{ entry: Entry }>("/api/momento", "PUT", { ...form, date: selected }); dirty.current = false; setVerses(result.entry.verses); setEntries((old) => [...(Object.values(form).some((value) => value.trim()) || result.entry.verses.length ? [result.entry] : []), ...(old ?? []).filter((item) => item.date !== result.entry.date)].sort((a, b) => b.date.localeCompare(a.date))); setEditing(false); setMessage("Registro salvo."); })}>Salvar registro</button><button className="btn secondary" disabled={busy} onClick={() => open(selected)}>Cancelar</button></div>
        </> : <article className="space">{form.title.trim() ? <h3 className="heading" style={{ overflowWrap: "anywhere" }}>{form.title.trim()}</h3> : null}{[form.body, form.reflection1, form.reflection2, form.reflection3].filter((text) => text.trim()).map((text, i) => <p className="space" key={i} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxWidth: "68ch", lineHeight: 1.75 }}>{text}</p>)}</article>}
        {editing && selected === today ? <div className="space">
          {!books.length ? <button className="btn secondary" disabled={busy} onClick={() => void act(picker)}>Adicionar versículo</button> : <>
            <label className="field">Edição<select value={edition} onChange={(e) => { setEdition(e.target.value); setChapterText(null); }}>{editions.map((e) => <option key={e.code} value={e.code}>{e.code} · {e.name}</option>)}</select></label>
            <label className="field">Livro<select value={book} onChange={(e) => { setBook(Number(e.target.value)); setChapter(1); setChapterText(null); }}>{books.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
            <label className="field">Capítulo<select value={chapter} onChange={(e) => { setChapter(Number(e.target.value)); setChapterText(null); }}>{Array.from({ length: books.find((b) => b.id === book)?.chapters ?? 1 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</select></label>
            <div className="actions"><button className="btn secondary" disabled={busy} onClick={() => void act(async () => { const data = await request<Chapter>(`/api/bible/chapter?edition=${encodeURIComponent(edition)}&book=${book}&chapter=${chapter}`); setChapterText(data); setVerse(data.verses[0]?.number ?? 0); })}>Carregar versículos</button></div>
            {chapterText ? <><label className="field">Versículo<select value={verse} onChange={(e) => setVerse(Number(e.target.value))}>{chapterText.verses.map((v) => <option key={v.number} value={v.number}>{v.number} · {v.text}</option>)}</select></label><div className="actions"><button className="btn secondary" disabled={busy || !verse} onClick={() => void act(async () => { const v = chapterText.verses.find((item) => item.number === verse); if (!v) return; const result = await request<{ entry: Entry }>("/api/momento/verses", "POST", { bookId: book, chapter, verse, editionCode: edition, verseText: v.text }); setVerses(result.entry.verses); setEntries((old) => [result.entry, ...(old ?? []).filter((item) => item.date !== result.entry.date)]); setMessage("Versículo adicionado."); })}>Adicionar</button></div></> : null}
          </>}
        </div> : null}
      </section> : <section className="space"><h2 className="heading">Histórico</h2>{!entries.some((entry) => entry.date === today) ? <button className="btn secondary" onClick={() => open(today, true)}>Escrever hoje</button> : null}{entries.length ? <div className="stack space">{entries.map((entry) => <button className="btn secondary" key={entry.date} onClick={() => open(entry.date)}><span style={{ whiteSpace: "normal", overflowWrap: "anywhere", minWidth: 0 }}>{longDate(entry.date)}{entry.title ? ` - ${entry.title}` : ""}</span></button>)}</div> : <p className="empty">Seus registros aparecerão aqui.</p>}</section>}
    </>}
  </>;
}
