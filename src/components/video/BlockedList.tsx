"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/shell/Toast";

export function BlockedList({ items }: { items: { id: string; name: string }[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function unblock(id: string) {
    setBusy(true);
    const res = await fetch(`/api/video-social/blocks/${id}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    toast(res?.ok ? "Pessoa desbloqueada." : "Não foi possível desbloquear. Tente novamente.");
    if (res?.ok) router.refresh();
  }

  return (
    <div className="stack">
      {items.map((b) => (
        <div className="row" key={b.id}>
          <strong style={{ flex: 1 }}>{b.name}</strong>
          <button className="btn secondary" type="button" disabled={busy} aria-label={`Desbloquear ${b.name}`} onClick={() => void unblock(b.id)}>
            Desbloquear
          </button>
        </div>
      ))}
    </div>
  );
}
