import { errorResponse, route } from "@/lib/http";

export const PUT = route(async () => errorResponse(410, "inpeace_required", "Para alterar sua senha, fale com a equipe da igreja."));
