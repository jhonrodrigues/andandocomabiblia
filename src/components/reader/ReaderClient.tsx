"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icon";
import { VerseArt } from "@/components/ui/VerseArt";
import { useToast } from "@/components/shell/Toast";
import { DayCelebration } from "@/components/plan/DayCelebration";
import type { ChapterDTO } from "@/modules/bible/service";
import { readerHref } from "@/modules/reading/links";
import { formatVerseRanges, HIGHLIGHT_LABELS } from "./format";
import { chapterSwipe } from "./swipe";
import { loadChapterOnce } from "./chapter-prefetch";
import { FUMS_SCRIPT, trackChapterView } from "./fums";

interface Book {
  id: number;
  name: string;
  chapters: number;
}
interface Edition {
  code: string;
  name: string;
}
interface SavedItem {
  id: string;
  verse: number;
  note: string | null;
}
interface PlanContext {
  date: string;
  read: boolean;
  dayDone: number;
  dayTotal: number;
}

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: ChapterDTO };

const COLORS = ["amber", "moss", "sky", "rose", "violet"] as const;

async function fetchChapter(edition: string, book: number, chapter: number, signal: AbortSignal): Promise<ChapterDTO> {
  const res = await fetch(`/api/bible/chapter?edition=${encodeURIComponent(edition)}&book=${book}&chapter=${chapter}`, { signal });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error?.message ?? "Não foi possível carregar o capítulo.");
  return body as ChapterDTO;
}

export function ReaderClient(props: {
  userId: string;
  editions: Edition[];
  editionCode: string;
  books: Book[];
  bookId: number;
  chapter: number;
  fontSize: number;
  highlights: { verse: number; color: string }[];
  saved: SavedItem[];
  plan: PlanContext | null;
  backHref: string;
  planDateLabel: string | null;
  prevHref: string | null;
  nextHref: string | null;
  /** Na Bíblia, sempre verdadeiro: não há dias. */
  prevInDay: boolean;
  nextInDay: boolean;
  prevChapter: { bookId: number; chapter: number } | null;
  nextChapter: { bookId: number; chapter: number } | null;
  nextDay: { href: string; label: string } | null;
}) {
  const { editions, editionCode, books, bookId, chapter, plan: planInit } = props;
  const router = useRouter();
  const toast = useToast();
  const [navigating, startNav] = useTransition();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [fontSize, setFontSize] = useState(props.fontSize);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [highlights, setHighlights] = useState<Map<number, string>>(new Map(props.highlights.map((h) => [h.verse, h.color])));
  const [saved, setSaved] = useState<Map<number, SavedItem>>(new Map(props.saved.map((s) => [s.verse, s])));
  const [plan, setPlan] = useState(planInit);
  const [celebrating, setCelebrating] = useState(false);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [showColors, setShowColors] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [comparison, setComparison] = useState<Record<string, Load>>({});
  const compareRef = useRef<HTMLDialogElement>(null);
  const shareRef = useRef<HTMLDialogElement>(null);
  const [sharing, setSharing] = useState(false);
  const [showSwipeHint, setShowSwipeHint] = useState(false);
  const [neighbors, setNeighbors] = useState<{ previous?: ChapterDTO; next?: ChapterDTO }>({});
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [settling, setSettling] = useState(false);
  const [frame, setFrame] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const swipeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fontTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const book = books.find((b) => b.id === bookId)!;
  const dayComplete = !!plan && plan.dayDone === plan.dayTotal;

  // Carrega o capítulo na API do servidor (que consulta o provedor bíblico).
  useEffect(() => {
    let cancelled = false;
    loadChapterOnce(props.userId, `${editionCode}:${bookId}:${chapter}`, (signal) => fetchChapter(editionCode, bookId, chapter, signal))
      .then((body) => {
        if (cancelled) return;
        setLoad({ status: "ready", data: body });
        // Retomada: a posição só é gravada depois que o capítulo realmente abriu.
        // O plano não mexe nela: retoma pelo primeiro capítulo pendente do dia.
        if (!plan) void fetch("/api/reader/position", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookId, chapter, editionCode }),
        }).catch(() => undefined);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setLoad({ status: "error", message: err.message || "Não foi possível carregar o capítulo." });
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editionCode, bookId, chapter, attempt]);

  useEffect(() => {
    if (load.status !== "ready") return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    let cancelled = false;
    for (const [direction, neighbor] of [["previous", props.prevChapter], ["next", props.nextChapter]] as const) {
      if (!neighbor) continue;
      void loadChapterOnce(props.userId, `${editionCode}:${neighbor.bookId}:${neighbor.chapter}`, (signal) => fetchChapter(editionCode, neighbor.bookId, neighbor.chapter, signal))
        .then((data) => { if (!cancelled) setNeighbors((current) => ({ ...current, [direction]: data })); })
        .catch(() => undefined);
    }
    return () => { cancelled = true; };
  }, [load.status, editionCode, bookId, chapter, props.userId, props.prevChapter, props.nextChapter]);

  const fumsToken = load.status === "ready" ? load.data.fumsToken : null;
  useEffect(() => { if (fumsToken) trackChapterView(fumsToken); }, [fumsToken]);

  useEffect(() => () => { clearTimeout(fontTimer.current); clearTimeout(swipeTimer.current); }, []);

  useEffect(() => {
    try {
      if (!localStorage.getItem("acb-reader-swipe-hint")) {
        // A dica só depende do armazenamento local e não afeta a renderização inicial.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setShowSwipeHint(true);
      }
    } catch { /* leitura continua mesmo sem armazenamento local */ }
  }, []);

  useEffect(() => {
    if (load.status !== "ready") return;
    const hash = window.location.hash;
    if (!/^#versiculo-\d+$/.test(hash)) return;
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: "center" }));
    return () => cancelAnimationFrame(frame);
  }, [load]);

  const go = (next: { ed?: string; bookId?: number; chapter?: number; verse?: number }) => {
    const target = readerHref({
      bookId: next.bookId ?? bookId,
      chapter: next.chapter ?? chapter,
      edition: next.ed ?? editionCode,
      date: plan?.date,
      mode: plan ? undefined : "livre",
      verse: next.verse,
    });
    startNav(() => router.push(target));
  };

  const changeEdition = (code: string, verse?: number) => {
    void fetch("/api/reader/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ editionCode: code }),
    }).catch(() => undefined);
    go({ ed: code, verse });
  };

  const changeFont = (delta: number) => {
    const next = Math.min(30, Math.max(16, fontSize + delta));
    setFontSize(next);
    clearTimeout(fontTimer.current);
    fontTimer.current = setTimeout(() => {
      void fetch("/api/reader/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fontSize: next }),
      }).catch(() => undefined);
    }, 400);
  };

  const verses = useMemo(() => (load.status === "ready" ? load.data.verses : []), [load]);
  const picked = useMemo(() => verses.filter((v) => selected.has(v.number)), [verses, selected]);
  const pickedNumbers = picked.map((v) => v.number);
  const allSaved = picked.length > 0 && picked.every((v) => saved.has(v.number));
  const anyHighlighted = picked.some((v) => highlights.has(v.number));
  const activeColor = picked.length > 0 && picked.every((v) => highlights.get(v.number) === highlights.get(picked[0].number)) ? highlights.get(picked[0].number) : undefined;
  const reference = `${book.name} ${chapter}:${formatVerseRanges(pickedNumbers)} (${editionCode})`;

  const loadComparison = (code: string) => {
    setComparison((current) => ({ ...current, [code]: { status: "loading" } }));
    void loadChapterOnce(props.userId, `${code}:${bookId}:${chapter}`, (signal) => fetchChapter(code, bookId, chapter, signal))
      .then((data) => {
        setComparison((current) => ({ ...current, [code]: { status: "ready", data } }));
        if (data.fumsToken) trackChapterView(data.fumsToken);
      })
      .catch((error: Error) => setComparison((current) => ({ ...current, [code]: { status: "error", message: error.message } })));
  };

  const openComparison = () => {
    setComparison({});
    compareRef.current?.showModal();
    for (const edition of editions) if (edition.code !== editionCode) loadComparison(edition.code);
  };

  const toggle = (n: number) => {
    setShowMore(false);
    if (selected.size === 1 && selected.has(n)) setShowColors(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });
  };

  async function api<T>(url: string, method: string, body?: unknown): Promise<T> {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message ?? "Não foi possível salvar. Tente novamente.");
    return data as T;
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setActionError("");
    try {
      await action();
    } catch (e) {
      setActionError((e as Error).message || "Não foi possível salvar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  const applyColor = (color: (typeof COLORS)[number]) =>
    run(async () => {
      const r = await api<{ highlights: { verse: number; color: string }[] }>("/api/reader/highlights", "PUT", {
        bookId, chapter, verses: pickedNumbers, color,
      });
      setHighlights(new Map(r.highlights.map((h) => [h.verse, h.color])));
      setSelected(new Set());
      setShowColors(false);
      toast(`Destaque ${HIGHLIGHT_LABELS[color].toLowerCase()} aplicado.`);
    });

  const clearColor = () =>
    run(async () => {
      const r = await api<{ highlights: { verse: number; color: string }[] }>("/api/reader/highlights", "DELETE", {
        bookId, chapter, verses: pickedNumbers,
      });
      setHighlights(new Map(r.highlights.map((h) => [h.verse, h.color])));
      setSelected(new Set());
      setShowColors(false);
      toast("Destaque removido.");
    });

  const openNote = () => {
    const first = saved.get(pickedNumbers[0]);
    setNoteText(picked.length === 1 ? (first?.note ?? "") : "");
    setActionError("");
    dialogRef.current?.showModal();
  };

  const saveWithNote = () =>
    run(async () => {
      const results = await Promise.all(
        picked.map((v) =>
          api<{ saved: SavedItem }>("/api/reader/saved", "POST", {
            bookId, chapter, verse: v.number, editionCode, verseText: v.text, note: noteText.trim() || null,
          }),
        ),
      );
      setSaved((prev) => {
        const next = new Map(prev);
        for (const r of results) next.set(r.saved.verse, r.saved);
        return next;
      });
      dialogRef.current?.close();
      setSelected(new Set());
      setShowColors(false);
      toast(picked.length > 1 ? "Versículos salvos." : "Versículo salvo.");
    });

  const removeSaved = () =>
    run(async () => {
      await Promise.all(picked.map((v) => api(`/api/reader/saved/${saved.get(v.number)!.id}`, "DELETE")));
      setSaved((prev) => {
        const next = new Map(prev);
        for (const v of picked) next.delete(v.number);
        return next;
      });
      setSelected(new Set());
      setShowColors(false);
      toast("Removido dos salvos.");
    });

  const copy = async () => {
    const text = `“${picked.map((v) => v.text).join(" ")}” — ${reference}`;
    try {
      await navigator.clipboard.writeText(text);
      setSelected(new Set());
      setShowColors(false);
      toast("Versículo copiado com a referência.");
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      if (ok) { setSelected(new Set()); setShowColors(false); }
      toast(ok ? "Versículo copiado com a referência." : "Não foi possível copiar. Selecione o texto manualmente.");
    }
  };

  const togglePlanRead = () =>
    run(async () => {
      if (!plan) return;
      const r = await api<{ day: { done: number; total: number; chapters: { bookId: number; chapter: number; read: boolean }[] } }>(
        "/api/progress", plan.read ? "DELETE" : "PUT", { date: plan.date, bookId, chapter },
      );
      const read = r.day.chapters.find((c) => c.bookId === bookId && c.chapter === chapter)?.read ?? false;
      setPlan({ ...plan, read, dayDone: r.day.done, dayTotal: r.day.total });
      setCelebrating(read && r.day.done === r.day.total);
      toast(read ? "Capítulo marcado como lido." : "Marcação removida.");
    });

  return (
    <>
      <header className="reader-topline">
        <Link href={props.backHref} className="round reader-back" aria-label="Voltar">
          <Icon name="back" />
        </Link>
        <div><h1>{book.name} {chapter}</h1><p>{props.planDateLabel ? `Plano · ${props.planDateLabel}` : "Bíblia"}</p></div>
        <div className="reader-font" aria-label="Tamanho da fonte">
          <button type="button" aria-label="Diminuir fonte" onClick={() => changeFont(-2)} disabled={fontSize <= 16}>A−</button>
          <button type="button" aria-label="Aumentar fonte" onClick={() => changeFont(2)} disabled={fontSize >= 30}>A+</button>
        </div>
      </header>
      <div className="reader-controls">
        <label className="field ed">
          Edição
          <select value={editionCode} disabled={navigating} onChange={(e) => changeEdition(e.target.value)}>
            {editions.map((e) => (
              <option key={e.code} value={e.code}>
                {e.code}
              </option>
            ))}
          </select>
        </label>
        {/* No plano, quem escolhe os capítulos é o dia; livro e capítulo livres ficam na Bíblia. */}
        {plan ? null : <><label className="field">
          Livro
          <select value={bookId} disabled={navigating} onChange={(e) => go({ bookId: Number(e.target.value), chapter: 1 })}>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Capítulo
          <select aria-label="Capítulo" value={chapter} disabled={navigating} onChange={(e) => go({ chapter: Number(e.target.value) })}>
            {Array.from({ length: book.chapters }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label></>}
      </div>
      {showSwipeHint ? <div className="reader-swipe-hint" role="note"><span>Deslize para mudar de capítulo.</span><button type="button" onClick={() => { try { localStorage.setItem("acb-reader-swipe-hint", "1"); } catch { /* opcional */ } setShowSwipeHint(false); }}>Entendi</button></div> : null}

      <article ref={articleRef} className="panel article reader-slide" data-dragging={dragging} style={dragX ? { transform: `translateX(${dragX}px)` } : undefined} aria-busy={load.status === "loading"}>
        <div className="reader-title">
          <h2>
            {book.name} {chapter}
          </h2>
          <small>
            {editionCode} · {editions.find((e) => e.code === editionCode)?.name}
          </small>
        </div>

        {load.status === "ready" && load.data.source.simulated ? (
          <p className="status" role="note">
            Texto de teste local: este capítulo NÃO vem da API bíblica real.
          </p>
        ) : null}

        {load.status === "loading" ? (
          <div role="status" aria-label="Carregando capítulo">
            {[92, 100, 84, 96, 70].map((w, i) => (
              <div key={i} className="skeleton" style={{ width: `${w}%` }} />
            ))}
          </div>
        ) : null}

        {load.status === "error" ? (
          <div className="reader-state" role="alert">
            <p className="empty" style={{ width: "100%" }}>
              {load.message}
            </p>
            <button type="button" className="btn primary" onClick={() => {
                setLoad({ status: "loading" });
                setAttempt((n) => n + 1);
              }}>
              Tentar novamente
            </button>
          </div>
        ) : null}

        {load.status === "ready" ? (
          <>
            <ol
              className="verses"
              style={{ fontSize }}
              aria-label={`${book.name} ${chapter}, versículos`}
              onTouchStart={(event) => {
                const touch = event.touches.length === 1 ? event.touches[0] : null;
                touchStart.current = touch && picked.length === 0 ? { x: touch.clientX, y: touch.clientY } : null;
                if (touchStart.current && articleRef.current && !navigating && !settling) {
                  const rect = articleRef.current.getBoundingClientRect();
                  const top = Math.max(0, rect.top);
                  setFrame({ left: rect.left, top, width: rect.width, height: Math.max(0, Math.min(window.innerHeight, rect.bottom) - top) });
                  setDragging(true);
                }
              }}
              onTouchMove={(event) => {
                const start = touchStart.current;
                const touch = event.touches.length === 1 ? event.touches[0] : null;
                if (!start || !touch || navigating || settling) return;
                const dx = touch.clientX - start.x;
                const dy = touch.clientY - start.y;
                if (Math.abs(dx) < Math.abs(dy) * 1.5 || (dx > 0 && !props.prevHref) || (dx < 0 && !props.nextHref)) { setDragX(0); return; }
                setDragX(dx);
              }}
              onTouchCancel={() => { touchStart.current = null; setDragging(false); setDragX(0); }}
              onTouchEnd={(event) => {
                const start = touchStart.current;
                touchStart.current = null;
                setDragging(false);
                if (!start || event.touches.length || event.changedTouches.length !== 1 || navigating || settling) { setDragX(0); return; }
                const touch = event.changedTouches[0];
                const direction = chapterSwipe(start, { x: touch.clientX, y: touch.clientY });
                const href = direction === "next" ? props.nextHref : direction === "previous" ? props.prevHref : null;
                if (href && direction) {
                  setSettling(true);
                  setDragX((direction === "next" ? -1 : 1) * (frame?.width ?? window.innerWidth));
                  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                  swipeTimer.current = setTimeout(() => startNav(() => router.push(href)), reduced ? 0 : 220);
                } else setDragX(0);
              }}
            >
              {verses.map((v) => {
                const s = saved.get(v.number);
                return (
                  <li key={v.number} id={`versiculo-${v.number}`} className="reader-verse-anchor">
                    <button
                      type="button"
                      className="verse"
                      data-color={highlights.get(v.number)}
                      aria-pressed={selected.has(v.number)}
                      onClick={() => toggle(v.number)}
                    >
                      <span className="vnum">{v.number}</span>
                      {v.text}
                      {s ? (
                        <span className="saved-mark" title="Salvo">
                          <Icon name="save" />
                          <span className="sr-only"> (salvo)</span>
                        </span>
                      ) : null}
                      {highlights.get(v.number) ? <span className="sr-only"> (destaque {HIGHLIGHT_LABELS[highlights.get(v.number)!]})</span> : null}
                    </button>
                    {s?.note ? <p className="verse-note">{s.note}</p> : null}
                  </li>
                );
              })}
            </ol>
            {load.data.copyright ? (
              <p className="reader-copyright">
                {load.data.copyright} Texto fornecido por <a href="https://api.bible" target="_blank" rel="noreferrer">API.Bible</a>.
              </p>
            ) : null}
            {fumsToken ? <Script src={FUMS_SCRIPT} strategy="lazyOnload" /> : null}

            {picked.length > 0 ? (
              <div className="sel-bar" role="region" aria-label="Ações para os versículos selecionados">
                <div className="sel-row sel-heading">
                  <span className="sel-count" aria-live="polite">
                    {book.name} {chapter}:{formatVerseRanges(pickedNumbers)} · {editionCode}
                  </span>
                  <button type="button" className="sel-clear" aria-label="Limpar seleção" onClick={() => { document.querySelector<HTMLButtonElement>(`#versiculo-${pickedNumbers[0]} button`)?.focus(); setSelected(new Set()); setShowColors(false); setShowMore(false); }}>
                    ×
                  </button>
                </div>
                <div className="sel-row sel-main">
                  <button type="button" className="btn primary" aria-expanded={showColors} onClick={() => { setShowColors(!showColors); setShowMore(false); }}>Destacar</button>
                  <button type="button" className="btn secondary" onClick={copy}>
                    Copiar
                  </button>
                  <button type="button" className="btn secondary" aria-expanded={showMore} aria-controls="selection-more" aria-describedby="selection-hint" onClick={() => { setShowMore(!showMore); setShowColors(false); }}>Mais ações <span aria-hidden="true">▾</span></button>
                </div>
                <p id="selection-hint" className="sel-hint">Compartilhar, comparar versões e {allSaved ? "editar nota" : "salvar nota"}</p>
                 <div id="selection-more" className="sel-more" hidden={!showMore}>
                  <button type="button" className="btn secondary" disabled={busy} onClick={() => void run(async () => {
                    await Promise.all(picked.map((v) => api("/api/momento/verses", "POST", { bookId, chapter, verse: v.number, editionCode, verseText: v.text })));
                    setSelected(new Set()); setShowMore(false); toast("Versículos adicionados ao Meu Momento de hoje.");
                  })}>Adicionar ao Meu Momento</button>
                  <button type="button" className="btn secondary" onClick={openComparison}><Icon name="book" /> Comparar versões</button>
                  <button type="button" className="btn secondary" onClick={() => { setSharing(true); shareRef.current?.showModal(); }}><Icon name="share" /> Compartilhar</button>
                  <button type="button" className="btn secondary" onClick={openNote} disabled={busy}>
                    <Icon name="save" />
                    {allSaved ? "Editar nota" : "Salvar nota"}
                  </button>
                  {allSaved ? (
                    <button type="button" className="btn secondary" onClick={removeSaved} disabled={busy}>
                      Remover dos salvos
                    </button>
                  ) : null}
                </div>
                {showColors ? <div className="sel-row">
                  <span className="sel-count">Destacar</span>
                  <div className="swatches" role="group" aria-label="Cor do destaque">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className="swatch-btn"
                        data-c={c}
                        aria-label={`Destacar em ${HIGHLIGHT_LABELS[c]}`}
                        aria-pressed={activeColor === c}
                        onClick={() => applyColor(c)}
                        disabled={busy}
                      />
                    ))}
                  </div>
                  {anyHighlighted ? (
                    <button type="button" className="btn secondary" onClick={clearColor} disabled={busy}>
                      Remover destaque
                    </button>
                  ) : null}
                </div> : null}
                {actionError ? (
                  <p role="alert" className="sel-count" style={{ color: "#ffc397" }}>
                    {actionError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </article>
      {frame && dragX !== 0 ? (() => {
        const previous = dragX > 0;
        const content = previous ? neighbors.previous : neighbors.next;
        const target = previous ? props.prevChapter : props.nextChapter;
        const name = target && books.find((b) => b.id === target.bookId)?.name;
        return <div className="reader-preview panel article" data-dragging={dragging} aria-hidden="true" style={{ ...frame, transform: `translateX(calc(${previous ? "-100%" : "100%"} + ${dragX}px))` }}>
          <h2>{name} {target?.chapter}</h2>
          {content ? <ol className="reader-preview-verses" style={{ fontSize }}>{content.verses.map((v) => <li key={v.number}><span>{v.number}</span> {v.text}</li>)}</ol> : <p className="subtle">Carregando capítulo…</p>}
        </div>;
      })() : null}

        {plan ? <section className="reader-completion space" aria-label="Plano de leitura">
          <div className="actions" style={{ marginTop: 0 }}>
            <button type="button" className="btn primary" onClick={togglePlanRead} disabled={busy || load.status !== "ready"}>
              <Icon name="check" />
              {plan.read ? "Desmarcar capítulo" : "Marcar como lido"}
            </button>
            <Link href={`/leitura/${plan.date}`} className="btn secondary">
              Voltar à lista do dia
            </Link>
            {plan.read && !dayComplete && props.nextInDay && props.nextHref ? <Link href={props.nextHref} className="btn inverse">Ler próximo capítulo do dia <Icon name="arrow" /></Link> : null}
            {props.nextDay && dayComplete ? <Link href={props.nextDay.href} className="btn inverse">{props.nextDay.label} <Icon name="arrow" /></Link> : null}
          </div>
          <p className="status" role="status">
            {plan.read ? "Capítulo lido." : "Capítulo ainda não marcado."} {plan.dayDone} de {plan.dayTotal} capítulos do dia{dayComplete ? " · dia concluído." : "."}
          </p>
          {actionError && picked.length === 0 ? (
            <p className="status error" role="alert">
              {actionError}
            </p>
          ) : null}
        </section> : null}
      <nav className="reader-pagination" aria-label={plan ? "Navegação entre capítulos do plano" : "Navegação entre capítulos"}>
        {props.prevHref ? <Link href={props.prevHref} className="btn secondary"><Icon name="back" /> {props.prevInDay ? "Anterior" : "Dia anterior"}</Link> : <span />}
        {props.nextHref ? <Link href={props.nextHref} className="btn secondary">{props.nextInDay ? "Próximo" : "Próximo dia"} <Icon name="arrow" /></Link> : null}
      </nav>
      {celebrating ? <DayCelebration /> : null}

      <dialog ref={shareRef} className="note-dialog compare-dialog reader-share" aria-labelledby="share-title" onClose={() => setSharing(false)}>
        <div className="reader-share-head"><h2 id="share-title" className="heading">Compartilhar versículos</h2><button type="button" className="btn secondary" onClick={() => shareRef.current?.close()}>Fechar</button></div>
        {sharing ? <VerseArt reference={`${book.name} ${chapter}:${formatVerseRanges(pickedNumbers)}`} edition={editionCode} text={picked.map((v) => v.text).join(" ")} filename="versiculo.png" /> : null}
      </dialog>

      <dialog ref={compareRef} className="note-dialog compare-dialog" aria-labelledby="compare-title">
        {Object.values(comparison).some((state) => state.status === "ready" && state.data.fumsToken) ? <Script src={FUMS_SCRIPT} strategy="lazyOnload" /> : null}
        <h2 id="compare-title" className="heading">Comparar versões</h2>
        <p className="quote"><strong>{book.name} {chapter}:{formatVerseRanges(pickedNumbers)}</strong></p>
        <div className="compare-list">
          {editions.map((edition) => {
            const state = edition.code === editionCode && load.status === "ready" ? load : comparison[edition.code];
            return <section className="compare-edition" key={edition.code}>
              <h3>{edition.code} · {edition.name}{edition.code === editionCode ? " · versão atual" : ""}</h3>
              {!state || state.status === "loading" ? <p role="status">Carregando versão…</p> : state.status === "error" ? <><p role="alert">Não foi possível carregar esta versão.</p><button type="button" className="btn secondary" onClick={() => loadComparison(edition.code)}>Tentar novamente</button></> : <>
                {pickedNumbers.map((number) => <p key={number}><strong>{number}</strong> {state.data.verses.find((v) => v.number === number)?.text ?? "Versículo indisponível nesta versão."}</p>)}
                {state.data.source.simulated ? <p>Texto de teste local.</p> : null}
                {edition.code !== editionCode ? <button type="button" className="btn secondary" onClick={() => { compareRef.current?.close(); changeEdition(edition.code, pickedNumbers[0]); }}>Ler em {edition.code}</button> : null}
              </>}
            </section>;
          })}
        </div>
        <div className="actions"><button type="button" className="btn secondary" onClick={() => compareRef.current?.close()}>Fechar</button></div>
      </dialog>

      <dialog
        ref={dialogRef}
        className="note-dialog"
        aria-labelledby="note-title"
        onClose={() => setActionError("")}
      >
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            void saveWithNote();
          }}
        >
          <h2 id="note-title" className="heading">
              Salvar versículo
          </h2>
          <p className="quote">
            <strong>{reference}</strong>
          </p>
          <label className="field">
            Nota (opcional)
            <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} maxLength={1000} />
          </label>
          {actionError ? (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          ) : null}
          <div className="actions">
            <button type="submit" className="btn primary" disabled={busy}>
              Salvar
            </button>
            <button type="button" className="btn secondary" onClick={() => dialogRef.current?.close()}>
              Cancelar
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
