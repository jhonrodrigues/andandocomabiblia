"use client";

import Image from "next/image";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/shell/Toast";

type Tone = "navy" | "orange";
type Format = "feed" | "story";

export function VerseArt({ reference, text, edition, filename = "versiculo-do-dia.png" }: { reference: string; text: string; edition: string | null; filename?: string }) {
  const toast = useToast();
  const [tone, setTone] = useState<Tone>("navy");
  const [format, setFormat] = useState<Format>("feed");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const label = edition ? `${reference} (${edition})` : reference;
  const size = text.length > 320 ? 46 : text.length > 160 ? 62 : 86;

  async function exportImage(share: boolean) {
    setBusy(true);
    setError("");
    try {
      await document.fonts.ready;
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = format === "story" ? 1920 : 1350;
      const ctx = canvas.getContext("2d")!;
      const orange = tone === "orange";
      ctx.fillStyle = orange ? "#e0680e" : "#112532";
      ctx.fillRect(0, 0, 1080, canvas.height);
      ctx.strokeStyle = orange ? "#11253235" : "#fffdfb35";
      ctx.lineWidth = 3;
      for (const radius of [410, 520]) {
        ctx.beginPath();
        ctx.arc(1040, canvas.height - 85, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      const brand = new window.Image();
      brand.src = "/assets/Marca_Cabecalho.png";
      await brand.decode();
      ctx.fillStyle = "#fffdfb";
      ctx.beginPath();
      ctx.roundRect(85, 85, 349, 167, 25);
      ctx.fill();
      ctx.drawImage(brand, 105, 120, 309, 98);
      ctx.fillStyle = orange ? "#112532" : "#fffdfb";
      const words = `“${text}”`.split(/\s+/);
      const top = 320;
      const bottom = canvas.height - 220;
      let fits = false;
      for (const fontSize of [86, 62, 46].filter((candidate) => candidate <= size)) {
        ctx.font = `720 ${fontSize}px Funnel, Arial`;
        const lines: string[] = [];
        let line = "";
        for (const word of words) {
          const next = line ? `${line} ${word}` : word;
          if (line && ctx.measureText(next).width > 900) {
            lines.push(line);
            line = word;
          } else line = next;
        }
        lines.push(line);
        const lineHeight = fontSize * 1.22;
        if (lines.length * lineHeight > bottom - top || lines.some((l) => ctx.measureText(l).width > 900)) continue;
        const baseline = top + (bottom - top - lines.length * lineHeight) / 2 + fontSize;
        lines.forEach((l, i) => ctx.fillText(l, 85, baseline + i * lineHeight));
        fits = true;
        break;
      }
      if (!fits) {
        setError(format === "story" ? "O trecho é longo para este formato. Selecione menos versículos." : "O trecho é longo para este formato. Selecione menos versículos ou escolha Stories.");
        return;
      }
      ctx.font = "700 43px Funnel, Arial";
      ctx.fillText(label, 85, canvas.height - 150, 910);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
      if (!blob) throw new Error("blob");
      const file = new File([blob], filename, { type: "image/png" });
      if (share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: label });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast(share ? "Imagem baixada para compartilhar." : "Imagem baixada.");
    } catch {
      setError("Não foi possível gerar a imagem.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="verse-layout">
      <figure className={`verse-art ${tone === "orange" ? "orange" : ""} ${format === "story" ? "story" : ""}`}>
        <Image className="plate" src="/assets/Marca_Cabecalho.png" alt="Andando com a Bíblia" width={115} height={37} unoptimized />
        <blockquote style={{ fontSize: `${size / 10.8}cqw` }}>“{text}”</blockquote>
        <cite>{label}</cite>
      </figure>
      <div className="controls">
        <fieldset>
          <legend>Cor</legend>
          <div className="chips">
            {(["navy", "orange"] as const).map((t) => (
              <button key={t} type="button" className={`chip${tone === t ? " on" : ""}`} aria-pressed={tone === t} onClick={() => setTone(t)}>
                {t === "navy" ? "Azul" : "Laranja"}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Formato</legend>
          <div className="chips">
            {(["feed", "story"] as const).map((f) => (
              <button key={f} type="button" className={`chip${format === f ? " on" : ""}`} aria-pressed={format === f} onClick={() => { setFormat(f); setError(""); }}>
                {f === "feed" ? "Feed 1080 × 1350" : "Stories 1080 × 1920"}
              </button>
            ))}
          </div>
        </fieldset>
        {error ? <p role="alert">{error}</p> : null}
        <div className="actions">
          <button type="button" className="btn primary" disabled={busy} onClick={() => exportImage(true)}>
            <Icon name="share" />
            Compartilhar
          </button>
          <button type="button" className="btn secondary" disabled={busy} onClick={() => exportImage(false)}>
            Baixar PNG
          </button>
        </div>
      </div>
    </div>
  );
}
