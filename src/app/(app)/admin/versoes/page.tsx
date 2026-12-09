import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { VersionsAdmin } from "@/components/admin/VersionsAdmin";
import { requirePageCapability } from "@/modules/accounts/guards";
import { listAllEditions } from "@/modules/bible/editions-admin";

export const metadata: Metadata = { title: "Versões da Bíblia" };

export default async function AdminVersions() {
  const user = await requirePageCapability("versions:manage");
  const editions = await listAllEditions();
  return (
    <>
      <AdminHead user={user} section="versoes" title="Versões da Bíblia" detail="Gerencie as fontes, a disponibilidade e a versão padrão." />
      <VersionsAdmin editions={editions.map((e) => ({ code: e.code, name: e.name, sourceId: e.sourceId, language: e.language, isActive: e.isActive, isDefault: e.isDefault, rightsStatus: e.rightsStatus, cacheAllowed: e.cacheAllowed, sourceNote: e.sourceNote }))} />
    </>
  );
}
