export type DailyJourneyKind = "verse" | "video" | "devotional" | "prayer";

export function dailyJourneyKinds(available: Record<DailyJourneyKind, boolean>): DailyJourneyKind[] {
  return (["verse", "video", "devotional", "prayer"] as const).filter((kind) => available[kind]);
}
