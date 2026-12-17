import "server-only";
import { db } from "@/lib/db";
import { fromDateOnly } from "@/lib/dates";
import { listActiveEditions } from "@/modules/bible/service";
import { parseLocalVideoRef } from "@/modules/video/contracts";
import { getAdminEntries } from "./service";

/** Tudo o que o editor guiado precisa para abrir um dia e continuar de onde parou. */
export async function getStudioData(date: string) {
  const [entries, editions] = await Promise.all([getAdminEntries(date), listActiveEditions()]);
  const localId = parseLocalVideoRef(entries.VIDEO.body);
  const select = { id: true, status: true, error: true } as const;
  // Sem vídeo escolhido, retoma o último enviado para a data: a pessoa pode ter saído antes de dar o título.
  const asset = localId
    ? await db.videoAsset.findUnique({ where: { id: localId }, select })
    : entries.VIDEO.body ? null : await db.videoAsset.findFirst({ where: { date: fromDateOnly(date) }, orderBy: { createdAt: "desc" }, select });
  return { entries, editions: editions.map((e) => e.code), asset };
}

export type StudioData = Awaited<ReturnType<typeof getStudioData>>;
