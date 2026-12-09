import type { Metadata } from "next";
import { Unavailable } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Comunidade" };

export default function Page() {
  return <Unavailable title="Comunidade" detail="Caminhe com a Lagoinha Alphaville." back="/" what="O convite da comunidade" note="O convite oficial da comunidade será disponibilizado pela igreja." />;
}
