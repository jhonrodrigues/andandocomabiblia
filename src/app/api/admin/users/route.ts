import { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { listUsers } from "@/modules/accounts/admin";

export const GET = route(async (req: NextRequest) => {
  await requireApiCapability("users:manage");
  return json({ users: await listUsers(req.nextUrl.searchParams.get("q") ?? "") });
});
