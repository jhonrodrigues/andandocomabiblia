"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { DailyJourney } from "@/components/content/DailyJourney";
import { useDayCall } from "@/components/admin/PastorDay";
import { longDate, longDateWithWeekday } from "@/lib/dates";
import { CONTENT_KINDS, CONTENT_LIMITS, KIND_LABEL } from "@/modules/content/labels";
import type { PastorDayView } from "@/modules/content/pastors";
import type { StudioData } from "@/modules/content/studio";
import { youtubeId } from "@/modules/content/youtube";
import { parseLocalVideoRef } from "@/modules/video/contracts";
import { useVideoUpload } from "./useVideoUpload";
import { VerseStep } from "./VerseStep";
import { VideoStep, videoStatus } from "./VideoStep";

type Kind = (typeof CONTENT_KINDS)[number];
export interface Fields { title: string; body: string; edition: string; image: string | null }
const REVIEW = CONTENT_KINDS.length;

const ASK: Record<Kind, { question: string; hint: string }> = {
  VERSE: { question: "Qual palavra Deus colocou no seu coração?", hint: "Escolha o versículo. O texto vem direto da Bíblia do app." },
  VIDEO: { question: "Agora, fale com a igreja", hint: "Um vídeo curto, do seu jeito. O celular já basta." },
  DEVOTIONAL: { question: "O que essa palavra nos ensina?", hint: "Escreva a reflexão do dia. Uma linha em branco separa os parágrafos." },
  PRAYER: { question: "Como vamos orar juntos?", hint: "Escreva a oração que encerra o devocional." },
};

/** O que vai ao servidor; trocar a imagem sem querer é evitado enviando-a só quando mudou. */
const snapshot = (f: Fields) => JSON.stringify([f.title.trim(), f.body.trim(), f.edition, f.image]);
const savable = (kind: Kind, f: Fields) =>
  !!f.title.trim() && !!f.body.trim() && f.body.trim().length <= CONTENT_LIMITS[kind] && (kind !== "VIDEO" || !!youtubeId(f.body) || !!parseLocalVideoRef(f.body));

export function ContentStudio({ mode, date, future, day, entries, editions, asset, start, exitHref }: StudioData & {
  mode: "team" | "pastor"; date: string; future: boolean; day: PastorDayView | null; start?: Kind; exitHref: string;
}) {
  const router = useRouter();
  const locked = mode === "pastor" && day?.status !== "DRAFT";

  const [fields, setFields] = useState<Record<Kind, Fields>>(() => {
    const pick = (k: Kind): Fields => ({ title: entries[k].title, body: entries[k].body, edition: entries[k].edition, image: entries[k].image });
    const video = pick("VIDEO");
    if (!video.body && asset && asset.status !== "FAILED" && asset.status !== "UPLOADING") video.body = `local:${asset.id}`;
    return { VERSE: pick("VERSE"), VIDEO: video, DEVOTIONAL: pick("DEVOTIONAL"), PRAYER: pick("PRAYER") };
  });
  const latest = useRef(fields);
  const saved = useRef<Record<Kind, string>>({ VERSE: "", VIDEO: "", DEVOTIONAL: "", PRAYER: "" });
  const savedImage = useRef(entries.VERSE.image);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const [published, setPublished] = useState(() => CONTENT_KINDS.every((k) => entries[k].hasPublished && !entries[k].hasDraft));
  const [onAir] = useState(() => CONTENT_KINDS.some((k) => entries[k].hasPublished));
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const call = useDayCall(date);

  const isDirty = (kind: Kind) => {
    const initial = JSON.stringify([entries[kind].title.trim(), entries[kind].body.trim(), entries[kind].edition, entries[kind].image]);
    return snapshot(latest.current[kind]) !== (saved.current[kind] || initial);
  };

  /** Salva em fila o que estiver completo e mudou. Devolve false se algo não pôde ser salvo. */
  function persist(): Promise<boolean> {
    clearTimeout(timer.current);
    queue.current = queue.current.then(async () => {
      let ok = true;
      for (const kind of CONTENT_KINDS) {
        const f = latest.current[kind];
        if (!isDirty(kind) || !savable(kind, f)) continue;
        setSaving("saving");
        const image = kind === "VERSE" && f.image !== savedImage.current ? { image: f.image } : {};
        const res = await fetch(mode === "pastor" ? `/api/admin/pastor-days/${date}/content` : "/api/admin/content", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, kind, title: f.title, body: f.body, edition: kind === "VERSE" ? f.edition || null : null, intent: "draft", ...image }),
        }).catch(() => null);
        if (!res?.ok) {
          const data = await res?.json().catch(() => null);
          setSaveError(data?.error?.message ?? "Sem conexão para salvar.");
          setSaving("error");
          ok = false;
          continue;
        }
        saved.current[kind] = snapshot(f);
        if (kind === "VERSE") savedImage.current = f.image;
        setPublished(false);
      }
      if (ok) setSaving((s) => (s === "idle" ? s : "saved"));
      return ok;
    });
    return queue.current;
  }

  function update(kind: Kind, patch: Partial<Fields>) {
    latest.current = { ...latest.current, [kind]: { ...latest.current[kind], ...patch } };
    setFields(latest.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void persist(), 900);
  }

  const upload = useVideoUpload(date, asset, (id) => update("VIDEO", { body: `local:${id}` }));
  const video = videoStatus(fields.VIDEO.body, upload);
  // Vídeo em preparo libera a próxima etapa; só o envio final espera ficar pronto.
  const complete = (kind: Kind) => savable(kind, fields[kind]) && (kind !== "VIDEO" || video.tone === "ready" || (video.tone === "busy" && upload.progress === null));
  const pending = CONTENT_KINDS.findIndex((k) => !complete(k));
  const firstOpen = pending < 0 ? REVIEW : pending;
  const reachable = (i: number) => (locked ? i === REVIEW : mode === "team" || i <= firstOpen);
  const [step, setStep] = useState(() => (locked ? REVIEW : start ? CONTENT_KINDS.indexOf(start) : firstOpen));
  const kind = step < REVIEW ? CONTENT_KINDS[step] : null;

  function go(next: number) {
    setActionError("");
    void persist();
    setStep(next);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
  }

  // Lê os valores atuais só na hora de sair, então um único registro basta.
  const unsafeToLeave = useRef<() => boolean>(() => false);
  useEffect(() => { unsafeToLeave.current = () => !locked && (upload.isUploading() || CONTENT_KINDS.some(isDirty)); });
  const warn = useCallback((e: BeforeUnloadEvent) => { if (unsafeToLeave.current()) e.preventDefault(); }, []);
  useEffect(() => {
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); clearTimeout(timer.current); };
  }, [warn]);

  async function leave() {
    if (!locked) await persist();
    if (unsafeToLeave.current() && !window.confirm(upload.isUploading() ? "O vídeo ainda está sendo enviado. Sair agora cancela o envio. Sair mesmo assim?" : "Há um item incompleto que não foi salvo. Sair mesmo assim?")) return;
    router.push(exitHref);
  }

  async function finish() {
    setBusy(true);
    setActionError("");
    // Nada é enviado sem que o servidor tenha exatamente o que está na tela.
    if (!(await persist()) || CONTENT_KINDS.some(isDirty)) {
      setActionError("Nem tudo foi salvo. Confira se há um item incompleto e tente de novo.");
    } else if (mode === "pastor") {
      await call.call("/status", { action: "submit" }, "Enviado para aprovação.");
    } else if (day?.status === "IN_REVIEW") {
      if (await call.call("/status", { action: "approve", submittedAt: day.submittedAt }, "Conteúdo aprovado.")) setPublished(true);
    } else {
      const res = await fetch("/api/admin/content/publish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date }) }).catch(() => null);
      const data = await res?.json().catch(() => null);
      if (res?.ok) { setPublished(true); router.refresh(); } else setActionError(data?.error?.message ?? "Não foi possível publicar. Tente novamente.");
    }
    setBusy(false);
    title.current?.focus({ preventScroll: true });
  }

  const appears = future ? `Aparece para os membros em ${longDate(date)}.` : "Já aparece para os membros.";
  const allDone = pending < 0;
  const videoReady = video.tone === "ready";
  // Dia que já estava no ar incompleto ainda pode ser corrigido pela equipe.
  const canFinish = (allDone && videoReady) || (mode === "team" && onAir && day?.status !== "IN_REVIEW" && !["busy", "error"].includes(video.tone));
  const done = locked || published;
  const heading = !locked ? (published ? "Publicado" : allDone ? "Está tudo aqui" : "Falta pouco") : day?.status === "APPROVED" ? "Aprovado" : "Enviado!";
  const lead = !locked
    ? published ? appears : allDone ? "Veja como o membro vai receber e confirme." : "Complete as etapas que faltam para concluir o dia."
    : day?.status === "APPROVED" ? appears : "Agora é com a equipe. Avisaremos quando for aprovado.";

  const journeyVideo = youtubeId(fields.VIDEO.body)
    ? { kind: "youtube" as const, id: youtubeId(fields.VIDEO.body) }
    : parseLocalVideoRef(fields.VIDEO.body) && videoReady ? { kind: "local" as const, id: parseLocalVideoRef(fields.VIDEO.body)! } : null;
  const text = (k: Kind) => (savable(k, fields[k]) ? { ...fields[k], author: day?.pastor ?? null } : null);

  return (
    <div className="studio">
      <header className="studio-top">
        <button type="button" className="studio-exit" onClick={() => void leave()}>← Sair</button>
        <div><strong>{longDateWithWeekday(date)}</strong></div>
        <p className="studio-save" data-state={saving} role="status">
          {saving === "saving" ? "Salvando…" : saving === "saved" ? "Salvo" : saving === "error" ? "Não salvo" : ""}
        </p>
      </header>

      <nav aria-label="Etapas">
        <ol className="studio-steps">
          {[...CONTENT_KINDS.map((k) => KIND_LABEL[k]), "Revisão"].map((label, i) => {
            const ok = i < REVIEW ? complete(CONTENT_KINDS[i]) : done;
            return (
              <li key={label} data-done={ok || undefined}>
                <button type="button" aria-current={i === step ? "step" : undefined} disabled={!reachable(i)} onClick={() => go(i)}>
                  <i aria-hidden="true">{ok ? "✓" : i + 1}</i>{label}<span className="sr-only">{ok ? ", concluída" : reachable(i) ? "" : ", bloqueada"}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <main className="studio-main" key={step}>
        {saving === "error" ? <p className="studio-error" role="alert">{saveError} <button type="button" className="studio-link" onClick={() => void persist()}>Salvar de novo</button></p> : null}
        {!locked && mode === "pastor" && day?.reviewNote ? <p className="studio-return"><strong>A equipe pediu um ajuste:</strong> {day.reviewNote}</p> : null}

        {kind ? (
          <>
            <p className="studio-eyebrow">{KIND_LABEL[kind]}</p>
            <h1 ref={title} tabIndex={-1}>{ASK[kind].question}</h1>
            <p className="studio-hint">{ASK[kind].hint}</p>
            {kind === "VERSE" ? <VerseStep fields={fields.VERSE} editions={editions} update={(p) => update("VERSE", p)} />
              : kind === "VIDEO" ? <VideoStep fields={fields.VIDEO} update={(p) => update("VIDEO", p)} upload={upload} />
                : <TextStep kind={kind} fields={fields[kind]} verse={fields.VERSE} update={(p) => update(kind, p)} />}
          </>
        ) : (
          <>
            {done ? <span className="studio-seal" aria-hidden="true">✓</span> : null}
            <h1 ref={title} tabIndex={-1}>{heading}</h1>
            <p className="studio-hint">{lead}</p>
            <ul className="studio-review">
              {CONTENT_KINDS.map((k, i) => (
                <li key={k}>
                  <div><small>{KIND_LABEL[k]}</small><b>{fields[k].title || "Ainda vazio"}</b>{k === "VIDEO" ? <span className="studio-status" data-tone={video.tone}>{video.text}</span> : null}</div>
                  {locked ? null : <button type="button" className="studio-link" aria-label={`Editar ${KIND_LABEL[k]}`} onClick={() => go(i)}>Editar</button>}
                </li>
              ))}
            </ul>
            <button type="button" className="studio-ghost" onClick={() => setPreview(true)}>Ver como o membro</button>
            {allDone && !videoReady && !done ? <p className="studio-note" role="status">Falta só o vídeo ficar pronto. O botão libera sozinho.</p> : null}
            {actionError || call.error ? <p className="studio-error" role="alert">{actionError || call.error}</p> : null}
          </>
        )}
      </main>

      <footer className="studio-bottom">
        {step > 0 && !locked ? <button type="button" className="studio-ghost" onClick={() => go(step - 1)}>Voltar</button> : <span />}
        {kind
          ? <button type="button" className="studio-next" disabled={!complete(kind) && !(mode === "team" && onAir)} onClick={() => go(step + 1)}>{step === REVIEW - 1 ? "Revisar" : "Continuar"}</button>
          : locked
            ? day?.status === "IN_REVIEW" ? <button type="button" className="studio-ghost" disabled={call.busy} onClick={() => void call.call("/status", { action: "withdraw" }, "Retirado da aprovação.")}>Retirar para corrigir</button> : null
            : published ? <button type="button" className="studio-next" onClick={() => void leave()}>Concluir</button>
              : <button type="button" className="studio-next" disabled={busy || call.busy || !canFinish} onClick={() => void finish()}>{busy ? "Um instante…" : mode === "pastor" ? "Enviar para aprovação" : day?.status === "IN_REVIEW" ? "Aprovar e publicar" : "Publicar"}</button>}
      </footer>

      {preview ? (
        <DailyJourney
          verse={text("VERSE")} devotional={text("DEVOTIONAL")} prayer={text("PRAYER")}
          video={journeyVideo ? { title: fields.VIDEO.title, source: journeyVideo } : null}
          date={date} dateLabel={longDateWithWeekday(date)} onClosePreview={() => setPreview(false)}
        />
      ) : null}
    </div>
  );
}

function TextStep({ kind, fields, verse, update }: { kind: "DEVOTIONAL" | "PRAYER"; fields: Fields; verse: Fields; update: (patch: Partial<Fields>) => void }) {
  const left = CONTENT_LIMITS[kind] - fields.body.length;
  const name = kind === "DEVOTIONAL" ? "Reflexão" : "Oração";
  return (
    <>
      {verse.body ? <blockquote className="studio-context">“{verse.body}”<cite>{verse.title}</cite></blockquote> : null}
      <div className="studio-write">
        <label><span className="sr-only">Título da {name.toLowerCase()}</span>
          <input value={fields.title} maxLength={90} placeholder="Dê um título" onChange={(e) => update({ title: e.target.value })} />
        </label>
        {/* O texto só é salvo com título: pedi-lo primeiro evita perder o que foi escrito. */}
        {fields.title.trim() || fields.body ? (
          <label><span className="sr-only">Texto da {name.toLowerCase()}</span>
            <textarea value={fields.body} maxLength={CONTENT_LIMITS[kind]} placeholder={kind === "DEVOTIONAL" ? "Comece a escrever…" : "Senhor, …"} onChange={(e) => update({ body: e.target.value })} />
          </label>
        ) : null}
      </div>
      {left < 300 ? <p className="studio-note">Restam {left} caracteres.</p> : null}
    </>
  );
}
