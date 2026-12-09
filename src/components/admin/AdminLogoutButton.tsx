"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AdminLogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="portal-logout"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/admin/auth/logout", { method: "POST" }).catch(() => null);
        router.replace("/entrar");
        router.refresh();
      }}
    >
      {busy ? "Saindo…" : "Sair do portal"}
    </button>
  );
}
