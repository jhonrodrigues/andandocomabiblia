const PAGE_SIZE = 50;

export function adminPagination(total: number, requested: unknown) {
  const parsed = typeof requested === "string" && /^\d+$/.test(requested) ? Number(requested) : 1;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.isSafeInteger(parsed) ? parsed : 1));
  return { page, pages, total, pageSize: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE };
}

export type AdminPage = ReturnType<typeof adminPagination>;
