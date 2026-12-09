import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { listBooks } from "@/modules/bible/service";

export const GET = route(async () => {
  await requireApiUser();
  return json({ books: listBooks() });
});
