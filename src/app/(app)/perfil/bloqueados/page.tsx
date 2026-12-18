import type { Metadata } from "next";
import { PageHead } from "@/components/ui/primitives";
import { BlockedList } from "@/components/video/BlockedList";
import { requirePageUser } from "@/modules/accounts/guards";
import { listBlocks } from "@/modules/video/social";

export const metadata: Metadata = { title: "Pessoas bloqueadas" };

export default async function BlockedPage() {
  const user = await requirePageUser();
  const items = await listBlocks(user.id);
  return (
    <>
      <PageHead title="Pessoas bloqueadas" detail="Você não vê os comentários de quem está nesta lista." back="/perfil" />
      {items.length ? <BlockedList items={items} /> : <p className="empty">Você não bloqueou ninguém.</p>}
    </>
  );
}
