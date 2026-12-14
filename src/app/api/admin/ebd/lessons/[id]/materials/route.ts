import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { addLink, linkSchema } from "@/modules/ebd/materials";

type Ctx = { params: Promise<{ id: string }> };

/** Adiciona um link (vídeo, Canva...) à aula. Arquivos usam /api/admin/ebd/materials/upload. */
export const POST = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("ebd:lessons");
  const m = await addLink(actor, z.string().uuid().parse((await params).id), linkSchema.parse(await readJson(req)));
  return json({ id: m.id }, 201);
});
