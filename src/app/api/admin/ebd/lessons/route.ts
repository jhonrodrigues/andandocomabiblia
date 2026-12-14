import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { listLessonsForPortal, scheduleLesson, scheduleSchema } from "@/modules/ebd/lessons";

export const GET = route(async () => {
  const actor = await requireApiCapability("ebd:lessons");
  return json(await listLessonsForPortal(actor));
});

export const POST = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("ebd:schedule");
  const lesson = await scheduleLesson(actor, scheduleSchema.parse(await readJson(req)));
  return json({ id: lesson.id }, 201);
});
