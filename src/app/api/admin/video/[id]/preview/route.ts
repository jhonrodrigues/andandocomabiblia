import { NextRequest } from "next/server";
import { z } from "zod";
import { route } from "@/lib/http";
import { requireAdminApiCapability } from "@/modules/accounts/guards";
import { streamVideo } from "@/modules/video/stream";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };
export const GET = route<Ctx>(async (req: NextRequest, { params }) => {
  await requireAdminApiCapability("plan:manage");
  return streamVideo(z.string().uuid().parse((await params).id), req.headers.get("range"), true);
});
