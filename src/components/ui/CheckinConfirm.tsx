"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

export function CheckinConfirm({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/ebd/checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      setError(data?.error?.message ?? "Não foi possível confirmar agora. Tente novamente.");
      return;
    }
    router.replace("/ebd/confirmado");
  }

  return (
    <>
      <div className="actions">
        <button type="button" className="btn primary" onClick={confirm} disabled={busy}>
          <Icon name="check" />
          {busy ? "Confirmando…" : "Confirmar presença"}
        </button>
      </div>
      {error ? (
        <p className="status error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
