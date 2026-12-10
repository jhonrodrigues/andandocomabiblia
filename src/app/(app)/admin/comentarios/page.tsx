import type { Metadata } from "next";
import Link from "next/link";
import { AdminHead } from "@/components/admin/AdminHead";
import { CommentModeration } from "@/components/admin/CommentModeration";
import { requirePageCapability } from "@/modules/accounts/guards";
import { listModeration } from "@/modules/video/social";

export const metadata: Metadata = { title: "Comentários do vídeo" };

export default async function AdminComments({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  const user = await requirePageCapability("plan:manage");
  const filter = (await searchParams).filtro === "todos" ? "all" : "pending";
  const rows = await listModeration(filter);
  return (
    <>
      <AdminHead user={user} section="comentarios" title="Comentários do vídeo" detail="Revise denúncias, oculte ou exclua comentários dos membros." />
      <nav className="admin-nav" aria-label="Filtro de comentários">
        <Link className="chip" href="/comentarios" aria-current={filter === "pending" ? "page" : undefined}>
          Para revisar
        </Link>
        <Link className="chip" href="/comentarios?filtro=todos" aria-current={filter === "all" ? "page" : undefined}>
          Todos
        </Link>
      </nav>
      <CommentModeration rows={rows} filter={filter} />
    </>
  );
}
