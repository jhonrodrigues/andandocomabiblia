import { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { listUsersPage } from "@/modules/accounts/admin";

export const GET = route(async (req: NextRequest) => {
  await requireApiCapability("users:manage");
  const params = req.nextUrl.searchParams;
  const { rows: users, pagination } = await listUsersPage(params.get("q") ?? "", params.get("pagina"));
  return json({ users, pagination });
});
