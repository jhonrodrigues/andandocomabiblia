import type { Metadata } from "next";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";

export const metadata: Metadata = { title: "Entrar no portal" };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<unknown> }) {
  await searchParams;
  return <AdminLoginForm exclusive={process.env.ADMIN_INPEACE_ONLY === "true"} />;
}
