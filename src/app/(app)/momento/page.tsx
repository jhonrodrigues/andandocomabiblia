import type { Metadata } from "next";
import { Momento } from "@/components/momento/Momento";

export const metadata: Metadata = { title: "Meu Momento" };
export default function Page() { return <Momento />; }
