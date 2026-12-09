import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/shell/Toast";
import "@/styles/prototype.css";
import "@/styles/app.css";

export const metadata: Metadata = {
  title: { default: "Andando com a Bíblia 2027", template: "%s · Andando com a Bíblia" },
  description: "Plano de leitura bíblica 2027 da Lagoinha Alphaville.",
  icons: { icon: "/assets/Simbolo.webp" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#112532",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
