import { NextRequest } from "next/server";
import { z } from "zod";
import { isDateOnly } from "@/lib/dates";
import { HttpError, json, readJson, route } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { requireApiCapability } from "@/modules/accounts/guards";
import { discardPastorDraft, savePastorContent } from "@/modules/content/pastors";
import { deleteContentSchema, saveContentSchema } from "@/modules/content/service";

type Ctx = { params: Promise<{ date: string }> };
const dateParam = z.string().refine(isDateOnly);
// A data vem da URL e a intenção é sempre rascunho: o pastor não publica nem agenda.
const saveSchema = saveContentSchema.omit({ date: true, intent: true, scheduledAt: true });

export const PUT = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("content:write");
  const date = dateParam.parse((await params).date);
  const input = saveSchema.parse(await readJson(req, 3 * 1024 * 1024));
  if (input.image && !(await hit(`verse-image:${actor.id}`, 60, 60 * 60_000)).allowed) {
    throw new HttpError(429, "image_rate_limit", "Muitos envios de imagem. Tente novamente mais tarde.");
  }
  await savePastorContent(actor, { ...input, date });
  return json({ ok: true });
});

export const DELETE = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("content:write");
  const { kind } = deleteContentSchema.pick({ kind: true }).parse(await readJson(req));
  await discardPastorDraft(actor, dateParam.parse((await params).date), kind);
  return json({ ok: true });
});
