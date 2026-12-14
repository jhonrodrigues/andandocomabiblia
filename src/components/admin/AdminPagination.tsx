import Link from "next/link";
import type { AdminPage } from "@/modules/admin/pagination";

export function AdminPagination({ path, filters, pagination: { page, pages, total, pageSize, skip } }: {
  path: string;
  filters: Record<string, string | undefined>;
  pagination: AdminPage;
}) {
  function href(target: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    params.set("pagina", String(target));
    return `${path}?${params}`;
  }
  return <nav className="actions" aria-label="Paginação dos resultados">
    <span className="subtle">{total ? `${skip + 1}–${Math.min(skip + pageSize, total)} de ${total} · Página ${page} de ${pages}` : "0 resultados"}</span>
    {page > 1 && <Link className="btn secondary" href={href(page - 1)}>Anterior</Link>}
    {page < pages && <Link className="btn secondary" href={href(page + 1)}>Próxima</Link>}
  </nav>;
}
