"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/shell/Toast";

interface Item {
  id: string;
  date: string;
  dateLabel: string;
  title: string;
}

export function SavedVideos({ items }: { items: Item[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function remove(item: Item) {
    setBusy(item.id);
    const res = await fetch("/api/video-social/save", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: item.date, saved: false }) }).catch(() => null);
    setBusy(null);
    if (!res?.ok) {
      toast("Não foi possível remover. Tente novamente.");
      return;
    }
    toast("Removido dos vídeos salvos.");
    router.refresh();
  }

  return (
    <ul className="stack saved-videos" aria-label="Vídeos salvos">
      {items.map((v) => (
        <li key={v.id} className="saved-card">
          <header>
            <strong>{v.title}</strong>
            <Link className="chip" href={`/video?data=${v.date}`}>
              Assistir
            </Link>
          </header>
          <p className="subtle">{v.dateLabel}</p>
          <div className="actions">
            <button className="btn secondary" type="button" disabled={busy === v.id} onClick={() => void remove(v)}>
              Remover
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
