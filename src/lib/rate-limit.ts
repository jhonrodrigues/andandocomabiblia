import "server-only";
import { db } from "@/lib/db";

// Limitador compartilhado (PostgreSQL): vale para várias réplicas e sobrevive a reinícios.
export async function hit(key: string, max: number, windowMs: number): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const since = new Date(Date.now() - windowMs);
  const recent = await db.rateLimitHit.findMany({
    where: { key, createdAt: { gte: since } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
    take: max,
  });
  if (recent.length >= max) {
    const wait = windowMs - (Date.now() - recent[0].createdAt.getTime());
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil(wait / 1000)) };
  }
  await db.rateLimitHit.create({ data: { key } });
  if (Math.random() < 0.02) {
    void db.rateLimitHit.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 3600_000) } } }).catch(() => undefined);
  }
  return { allowed: true, retryAfterSec: 0 };
}

export async function reset(key: string) {
  await db.rateLimitHit.deleteMany({ where: { key } });
}
