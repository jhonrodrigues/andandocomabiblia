import Image from "next/image";
import type { ReactNode } from "react";

export function AdminLoginFrame({ children }: { children: ReactNode }) {
  return (
    <main className="admin-login-page">
      <div className="admin-login-brand">
        <Image src="/assets/Marca_Cabecalho.png" width={484} height={154} alt="Andando com a Bíblia" unoptimized priority />
        <span>Lagoinha Alphaville · Administração</span>
      </div>
      {children}
      <p className="subtle">Acesso restrito à equipe autorizada.</p>
    </main>
  );
}
