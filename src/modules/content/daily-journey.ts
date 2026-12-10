export type DailyJourneyKind = "verse" | "video" | "devotional";

export function dailyJourneyKinds(available: Record<DailyJourneyKind, boolean>): DailyJourneyKind[] {
  return (["verse", "video", "devotional"] as const).filter((kind) => available[kind]);
}
