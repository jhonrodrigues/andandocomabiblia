"use client";

import Image from "next/image";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/shell/Toast";

type Tone = "navy" | "orange";
type Format = "feed" | "story";

export function VerseArt({ reference, text, edition }: { reference: string; text: string; edition: string | null }) {
  const toast = useToast();
  const [tone, setTone] = useState<Tone>("navy");
  const [format, setFormat] = useState<Format>("feed");
  const [busy, setBusy] = useState(false);
  const label = edition ? `${reference} (${edition})` : reference;

  async function exportImage(share: boolean) {
    setBusy(true);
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
      ctx.font = "720 86px Funnel, Arial";
      const words = `“${text}”`.split(/\s+/);
      const lines: string[] = [];
      let line = "";
      for (const w of words) {
        const next = line ? `${line} ${w}` : w;
        if (ctx.measureText(next).width > 900) {
          lines.push(line);
          line = w;
        } else line = next;
      }
      lines.push(line);
      lines.forEach((l, i) => ctx.fillText(l, 85, canvas.height * 0.45 + i * 105));
      ctx.font = "700 43px Funnel, Arial";
      ctx.fillText(label, 85, canvas.height - 150, 910);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
      if (!blob) throw new Error("blob");
      const file = new File([blob], "versiculo-do-dia.png", { type: "image/png" });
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
      toast("Não foi possível gerar a imagem.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="verse-layout">
      <figure className={`verse-art ${tone === "orange" ? "orange" : ""} ${format === "story" ? "story" : ""}`}>
        <Image className="plate" src="/assets/Marca_Cabecalho.png" alt="Andando com a Bíblia" width={115} height={37} unoptimized />
        <blockquote>“{text}”</blockquote>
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
              <button key={f} type="button" className={`chip${format === f ? " on" : ""}`} aria-pressed={format === f} onClick={() => setFormat(f)}>
                {f === "feed" ? "Feed 1080 × 1350" : "Stories 1080 × 1920"}
              </button>
            ))}
          </div>
        </fieldset>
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
