import { z } from "zod";
import { route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { materialResponse, openMaterial } from "@/modules/ebd/materials";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

/** Material de aula publicada para o membro logado. */
export const GET = route<Ctx>(async (_req, { params }) => {
  await requireApiUser();
  return materialResponse(await openMaterial(z.string().uuid().parse((await params).id), null));
});
