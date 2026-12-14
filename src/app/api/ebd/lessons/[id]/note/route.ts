import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { noteSchema, saveNote } from "@/modules/ebd/study";

type Ctx = { params: Promise<{ id: string }> };

/** Anotação privada do próprio membro; corpo vazio apaga. */
export const PUT = route<Ctx>(async (req: NextRequest, { params }) => {
  const user = await requireApiUser();
  const { body } = noteSchema.parse(await readJson(req));
  await saveNote(user.id, z.string().uuid().parse((await params).id), body);
  return json({ ok: true });
});
