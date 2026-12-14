import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { contentSchema, deleteLesson, getLessonForPortal, scheduleSchema, updateContent, updateSchedule } from "@/modules/ebd/lessons";
import { removeFiles } from "@/modules/ebd/materials";

type Ctx = { params: Promise<{ id: string }> };
const lessonId = async (params: Ctx["params"]) => z.string().uuid().parse((await params).id);

export const GET = route<Ctx>(async (_req, { params }) => {
  const actor = await requireApiCapability("ebd:lessons");
  return json(await getLessonForPortal(actor, await lessonId(params)));
});

/** Conteúdo da aula (professor em rascunho; equipe do horário a qualquer momento). */
export const PUT = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("ebd:lessons");
  await updateContent(actor, await lessonId(params), contentSchema.parse(await readJson(req)));
  return json({ ok: true });
});

/** Escala: data, horário, professor e tema. */
export const PATCH = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("ebd:schedule");
  await updateSchedule(actor, await lessonId(params), scheduleSchema.parse(await readJson(req)));
  return json({ ok: true });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const actor = await requireApiCapability("ebd:schedule");
  await removeFiles(await deleteLesson(actor, await lessonId(params)));
  return json({ ok: true });
});
