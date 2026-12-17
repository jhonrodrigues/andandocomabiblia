import type { ContentKind, PastorDayStatus } from "@prisma/client";

export const DAY_STATUS_LABEL: Record<PastorDayStatus, string> = { DRAFT: "Em preparação", IN_REVIEW: "Aguardando aprovação", APPROVED: "Aprovado" };

export const KIND_LABEL: Record<ContentKind, string> = { DEVOTIONAL: "Devocional", VIDEO: "Vídeo", VERSE: "Versículo", PRAYER: "Oração" };
