"use client";

import { useRef, useState } from "react";
import { BOOKS } from "@/modules/bible/canon";
import { CONTENT_LIMITS } from "@/modules/content/labels";
import type { Fields } from "./ContentStudio";

type Verse = { number: number; text: string };

export function VerseStep({ fields, editions, update }: { fields: Fields; editions: string[]; update: (patch: Partial<Fields>) => void }) {
  const [edition, setEdition] = useState(fields.edition || editions[0] || "");
  const [book, setBook] = useState(0);
  const [chapter, setChapter] = useState(0);
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(0);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState(false);
  const request = useRef(0);
  const info = BOOKS.find((b) => b.id === book);

  function pick(list: Verse[], first: number, last: number, code = edition) {
    setFrom(first);
    setTo(last);
    if (!first || !info) return;
    const end = Math.max(first, last);
    const body = list.filter((v) => v.number >= first && v.number <= end).map((v) => v.text).join(" ");
    if (body) update({ title: `${info.name} ${chapter}:${first}${end > first ? `-${end}` : ""}`, body, edition: code });
  }

  async function load(code: string, nextChapter: number, keep = false) {
    const id = ++request.current;
    setChapter(nextChapter);
    setVerses([]);
    setError("");
    if (!keep) { setFrom(0); setTo(0); }
    if (!nextChapter) return;
    setLoading(true);
    const res = await fetch(`/api/admin/bible?edition=${encodeURIComponent(code)}&book=${book}&chapter=${nextChapter}`).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (id !== request.current) return; // outra escolha foi feita enquanto carregava
    setLoading(false);
    if (!res?.ok) {
      setError("Não conseguimos abrir este capítulo agora. Tente outra versão ou escreva o texto.");
      setManual(true);
      return;
    }
    setVerses(data.verses);
    if (keep) pick(data.verses, from, to, code);
  }

  async function pickImage(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) return setError("Escolha uma imagem JPEG, PNG ou WebP de até 2 MiB.");
    setError("");
    const reader = new FileReader();
    reader.onload = () => update({ image: typeof reader.result === "string" ? reader.result : null });
    reader.onerror = () => setError("Não foi possível ler a imagem. Tente novamente.");
    reader.readAsDataURL(file);
  }

  const over = fields.body.length > CONTENT_LIMITS.VERSE;
  return (
    <>
      <div className="studio-picker">
        <label>Livro
          <select value={book} onChange={(e) => { request.current++; setLoading(false); setBook(Number(e.target.value)); setChapter(0); setVerses([]); setFrom(0); setTo(0); }}>
            <option value={0} disabled>Escolha</option>
            {(["AT", "NT"] as const).map((t) => (
              <optgroup key={t} label={t === "AT" ? "Antigo Testamento" : "Novo Testamento"}>
                {BOOKS.filter((b) => b.testament === t).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label>Capítulo
          <select value={chapter} disabled={!info} onChange={(e) => void load(edition, Number(e.target.value))}>
            <option value={0} disabled>–</option>
            {Array.from({ length: info?.chapters ?? 0 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <label>Versículo
          <select value={from} disabled={!verses.length} onChange={(e) => pick(verses, Number(e.target.value), 0)}>
            <option value={0} disabled>–</option>
            {verses.map((v) => <option key={v.number} value={v.number}>{v.number}</option>)}
          </select>
        </label>
        <label>Até
          <select value={to} disabled={!from} onChange={(e) => pick(verses, from, Number(e.target.value))}>
            <option value={0}>só este</option>
            {verses.filter((v) => v.number > from).map((v) => <option key={v.number} value={v.number}>{v.number}</option>)}
          </select>
        </label>
        <label>Versão
          <select value={edition} onChange={(e) => {
            const code = e.target.value;
            setEdition(code);
            if (chapter) void load(code, chapter, true);
            // Com texto já salvo e sem capítulo aberto, trocar só a sigla atribuiria o texto à versão errada.
            else if (manual || !fields.body) update({ edition: code });
          }}>
            {editions.map((code) => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
      </div>
      <p className="studio-note" role="status">{loading ? "Abrindo a Bíblia…" : ""}</p>
      {error ? <p className="studio-error" role="alert">{error}</p> : null}

      <figure className="studio-verse" data-empty={!fields.body || undefined} style={fields.image ? { backgroundImage: `linear-gradient(#112532aa,#112532cc), url('${fields.image}')` } : undefined}>
        {fields.body
          ? <><blockquote key={fields.body}>“{fields.body}”</blockquote><figcaption>{fields.title}{fields.edition ? ` · ${fields.edition}` : ""}</figcaption></>
          : <figcaption>O versículo aparece aqui</figcaption>}
      </figure>
      {over ? <p className="studio-error" role="alert">O trecho tem {fields.body.length} caracteres e o limite é {CONTENT_LIMITS.VERSE}. Escolha menos versículos ou ajuste o texto.</p> : null}

      <div className="studio-links">
        <label className="studio-link">{fields.image ? "Trocar imagem de fundo" : "Usar uma imagem de fundo (opcional)"}
          <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {fields.image ? <button type="button" className="studio-link" onClick={() => update({ image: null })}>Remover imagem</button> : null}
        <button type="button" className="studio-link" aria-expanded={manual || over} onClick={() => setManual((v) => !v)}>Ajustar o texto</button>
      </div>
      {manual || over ? (
        <div className="studio-fields">
          <label>Referência<input value={fields.title} maxLength={90} onChange={(e) => update({ title: e.target.value, edition: fields.edition || edition })} /></label>
          <label>Texto do versículo<textarea rows={4} value={fields.body} onChange={(e) => update({ body: e.target.value, edition: fields.edition || edition })} /></label>
        </div>
      ) : null}
    </>
  );
}
