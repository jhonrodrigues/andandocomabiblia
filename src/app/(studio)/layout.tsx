import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { requestSurface } from "@/lib/request-surface";
import "@/styles/studio.css";

/** Editor em tela cheia do portal, sem menu. Cada página valida a própria permissão. */
export default async function StudioLayout({ children }: { children: ReactNode }) {
  if ((await requestSurface()) !== "ADMIN") notFound();
  return children;
}
