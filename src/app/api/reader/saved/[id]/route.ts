import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { noteSchema, removeSaved, updateSavedNote } from "@/modules/reading/personal";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req: NextRequest, { params }) => {
  const user = await requireApiUser();
  const { id } = await params;
  const { note } = noteSchema.parse(await readJson(req));
  return json({ saved: await updateSavedNote(user.id, id, note) });
});

export const DELETE = route<Ctx>(async (_req: NextRequest, { params }) => {
  const user = await requireApiUser();
  const { id } = await params;
  await removeSaved(user.id, id);
  return json({ ok: true });
});
