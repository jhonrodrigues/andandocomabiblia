import { errorResponse, route } from "@/lib/http";

export const POST = route(async () => errorResponse(410, "inpeace_required", "Entre com seu cadastro de membro."));
