import { z } from "zod";
import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { NextRequest } from "next/server";
import { readJson } from "@/lib/http";
import { materialResponse, moveMaterial, openMaterial, removeMaterial } from "@/modules/ebd/materials";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

/** Prévia no portal: professor da aula, equipe do horário ou quem monta a escala. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const actor = await requireApiCapability("ebd:lessons");
  return materialResponse(await openMaterial(z.string().uuid().parse((await params).id), actor));
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const actor = await requireApiCapability("ebd:lessons");
  await removeMaterial(actor, z.string().uuid().parse((await params).id));
  return json({ ok: true });
});

/** Reordena: { direction: "up" | "down" }. */
export const PATCH = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("ebd:lessons");
  const { direction } = z.object({ direction: z.enum(["up", "down"]) }).parse(await readJson(req));
  await moveMaterial(actor, z.string().uuid().parse((await params).id), direction);
  return json({ ok: true });
});
