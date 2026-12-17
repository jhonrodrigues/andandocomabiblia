import type { ContentKind, PastorDayStatus } from "@prisma/client";

export const DAY_STATUS_LABEL: Record<PastorDayStatus, string> = { DRAFT: "Em preparação", IN_REVIEW: "Aguardando aprovação", APPROVED: "Aprovado" };

// Ordem em que o membro vê o dia.
export const CONTENT_KINDS = ["VERSE", "VIDEO", "DEVOTIONAL", "PRAYER"] as const;

export const CONTENT_LIMITS: Record<ContentKind, number> = { DEVOTIONAL: 5000, VIDEO: 400, VERSE: 220, PRAYER: 2000 };

export const KIND_LABEL: Record<ContentKind, string> = { DEVOTIONAL: "Devocional", VIDEO: "Vídeo", VERSE: "Versículo", PRAYER: "Oração" };
