import { errorResponse, route } from "@/lib/http";

export const PUT = route(async () => errorResponse(410, "inpeace_required", "Altere sua senha no InPeace."));
