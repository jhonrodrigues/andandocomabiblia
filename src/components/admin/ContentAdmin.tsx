"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/shell/Toast";
import { VideoUpload } from "@/components/admin/VideoUpload";
import { parseLocalVideoRef } from "@/modules/video/contracts";

type Kind = "DEVOTIONAL" | "VIDEO" | "VERSE" | "PRAYER";
interface Entry {
  status: string;
  title: string;
  body: string;
  edition: string;
  image: string | null;
  scheduledAt: string | null;
  hasPublished: boolean;
  hasDraft: boolean;
}

const META: Record<Kind, { heading: string; titleLabel: string; bodyLabel: string; max: number }> = {
  DEVOTIONAL: { heading: "Devocional", titleLabel: "Título", bodyLabel: "Reflexão do dia", max: 5000 },
  VIDEO: { heading: "Vídeo do dia", titleLabel: "Título", bodyLabel: "Link do YouTube", max: 400 },
  VERSE: { heading: "Versículo do dia", titleLabel: "Referência bíblica", bodyLabel: "Texto do versículo", max: 220 },
  PRAYER: { heading: "Oração do dia", titleLabel: "Título", bodyLabel: "Texto da oração", max: 2000 },
};

const toIsoSp = (local: string) => new Date(`${local}:00-03:00`).toISOString();
const toLocalSp = (iso: string | null) => iso
  ? new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)).replace(" ", "T")
  : "";

/** Modo do pastor: só salva rascunho, por rota própria; `locked` mostra o conteúdo sem edição. */
interface PastorMode { locked: boolean }

function Form({ date, kind, entry, editions, pastor }: { date: string; kind: Kind; entry: Entry; editions: string[]; pastor?: PastorMode }) {
  const endpoint = pastor ? `/api/admin/pastor-days/${date}/content` : "/api/admin/content";
  const locked = !!pastor?.locked;
  const router = useRouter();
  const toast = useToast();
  const m = META[kind];
  const [title, setTitle] = useState(entry.title);
  const [body, setBody] = useState(entry.body);
  const [edition, setEdition] = useState(entry.edition);
  const [image, setImage] = useState<string | null>(entry.image);
  const [imageDirty, setImageDirty] = useState(false);
  const [imageReading, setImageReading] = useState(false);
  const [when, setWhen] = useState(() => toLocalSp(entry.scheduledAt));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(locked);

  async function remove(version: "draft" | "published") {
    const description = version === "draft"
      ? "Excluir o rascunho e cancelar qualquer agendamento? O conteúdo publicado, se existir, será mantido."
      : "Despublicar este conteúdo? Ele deixará de aparecer para os membros. O rascunho, se existir, será mantido.";
    if (!window.confirm(description)) return;
    setBusy(true);
    setError("");
    const res = await fetch(endpoint, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, kind, version }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(data?.error?.message ?? "Não foi possível remover o conteúdo. Tente novamente.");
      return;
    }
    toast(version === "draft" ? "Rascunho excluído." : "Conteúdo despublicado.");
    router.refresh();
  }

  async function send(intent: "draft" | "publish" | "schedule") {
    setBusy(true);
    setError("");
    if (intent === "schedule" && !when) {
      setBusy(false);
      setError("Informe a data e a hora do agendamento.");
      return;
    }
    const res = await fetch(endpoint, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, kind, title, body, edition: kind === "VERSE" ? edition || null : null, ...(kind === "VERSE" && imageDirty ? { image } : {}), intent, ...(intent === "schedule" ? { scheduledAt: toIsoSp(when) } : {}) }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(data?.error?.message ?? "Não foi possível salvar. Tente novamente.");
      return;
    }
    toast(intent === "publish" ? "Conteúdo publicado." : intent === "schedule" ? "Publicação agendada." : "Rascunho salvo.");
    setImageDirty(false);
    router.refresh();
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
  }

  return (
    <section className="panel admin-form" id={`editor-${kind.toLowerCase()}`} aria-label={m.heading}>
      <div className="admin-meta">
        <h2 className="heading">{m.heading}</h2>
        <span className="badge">
          {entry.status}
          {entry.scheduledAt ? ` · ${new Date(entry.scheduledAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}` : ""}
        </span>
      </div>
      {locked ? null : <form id={`daily-${kind.toLowerCase()}`} onSubmit={onSubmit}>
        <label className="field">
          {m.titleLabel}
          <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={90} />
        </label>
        {kind === "VIDEO" ? (
          <>
            <VideoUpload date={date} selected={body} onSelect={setBody} />
            <label className="field">
              {m.bodyLabel}
              <input type="url" value={parseLocalVideoRef(body) ? "" : body} onChange={(e) => setBody(e.target.value)} maxLength={m.max} placeholder="Opcional: link do YouTube" />
            </label>
            {parseLocalVideoRef(body) ? <p className="subtle space">Fonte selecionada: vídeo do servidor. Salve o rascunho ou publique para confirmar.</p> : null}
          </>
        ) : (
          <label className="field">
            {m.bodyLabel}
            <textarea value={body} onChange={(e) => setBody(e.target.value)} required maxLength={m.max} />
          </label>
        )}
        {kind === "VERSE" ? (
          <>
          <label className="field">
            Edição do texto
            <select value={edition} onChange={(e) => setEdition(e.target.value)}>
              <option value="">Sem edição indicada</option>
              {editions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Imagem de fundo (opcional)
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || imageReading} onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
                setError("Escolha uma imagem JPEG, PNG ou WebP de até 2 MiB.");
                e.target.value = "";
                return;
              }
              setError("");
              setImageReading(true);
              const reader = new FileReader();
              reader.onload = () => { setImage(typeof reader.result === "string" ? reader.result : null); setImageDirty(true); setImageReading(false); };
              reader.onerror = () => { setError("Não foi possível ler a imagem. Tente novamente."); setImageReading(false); };
              reader.readAsDataURL(file);
              e.target.value = "";
            }} />
          </label>
          <p className="subtle space">JPEG, PNG ou WebP, até 2 MiB. Sem imagem, será usado o fundo padrão.</p>
          {image ? <button className="content-remove" type="button" onClick={() => { setImage(null); setImageDirty(true); }}>Remover imagem</button> : null}
          </>
        ) : null}
        {pastor ? null : <label className="field">
          Agendar para (horário de Brasília)
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </label>}
        <p className="subtle space" role="alert">
          {error}
        </p>
        <div className="actions">
          <button type="button" className="btn secondary" disabled={busy || imageReading} onClick={() => send("draft")}>
            Salvar rascunho
          </button>
          {pastor ? null : <button type="button" className="btn secondary" disabled={busy || imageReading} onClick={() => send("schedule")}>
            Agendar
          </button>}
          <button type="button" className="btn secondary" onClick={() => setPreview((v) => !v)} aria-expanded={preview}>
            Prévia
          </button>
          {pastor ? null : <button type="button" className="btn primary" disabled={busy || imageReading} onClick={() => send("publish")}>
            Publicar
          </button>}
        </div>
        {(entry.hasDraft || (entry.hasPublished && !pastor)) ? (
          <div className="content-remove-actions" aria-label={`Gerenciar versões de ${m.heading}`}>
            {entry.hasDraft ? <button type="button" className="content-remove" disabled={busy} onClick={() => remove("draft")}>{entry.scheduledAt ? "Excluir rascunho e cancelar agendamento" : "Excluir rascunho"}</button> : null}
            {entry.hasPublished && !pastor ? <button type="button" className="content-remove" disabled={busy} onClick={() => remove("published")}>Despublicar</button> : null}
          </div>
        ) : null}
      </form>}
      {preview && !(locked && !entry.title) ? (
        <div className="panel article space" role="region" aria-label={`Prévia de ${m.heading}`}>
          <span className="label">Prévia · como o membro verá</span>
          <h2>{title || "(sem título)"}</h2>
          {kind === "VERSE" ? (
            <blockquote className={image ? "verse-admin-preview" : undefined} style={image ? { backgroundImage: `linear-gradient(#112532aa,#112532cc), url('${image}')` } : undefined}>
              “{body}” {edition ? `(${edition})` : ""}
            </blockquote>
          ) : kind === "VIDEO" ? (
            parseLocalVideoRef(body) ? <video controls playsInline preload="metadata" className="admin-video-preview" src={`/api/admin/video/${parseLocalVideoRef(body)}/preview`}>Seu navegador não suporta vídeo.</video> : <p className="subtle" style={{ wordBreak: "break-all" }}>{body}</p>
          ) : (
            body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)
          )}
        </div>
      ) : null}
    </section>
  );
}

export function ContentAdmin({ date, entries, editions, pastor }: { date: string; entries: Record<Kind, Entry>; editions: string[]; pastor?: PastorMode }) {
  const router = useRouter();
  return (
    <>
      {pastor ? null : <div className="panel admin-form space">
        <label className="field">
          Data do conteúdo
          <input type="date" id="admin-content-date" value={date} required onChange={(e) => e.target.value && router.push(`/conteudo?data=${e.target.value}`)} />
        </label>
      </div>}
      <div className="stack space">
        {(["DEVOTIONAL", "VIDEO", "VERSE", "PRAYER"] as const).map((k) => (
          <Form key={`${date}:${k}:${entries[k].status}:${entries[k].title}:${entries[k].scheduledAt ?? ""}:${!!pastor?.locked}`} date={date} kind={k} entry={entries[k]} editions={editions} pastor={pastor} />
        ))}
      </div>
    </>
  );
}
