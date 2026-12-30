import type { Attendance, Slot } from "@/components/ui";
import type { Ref } from "./reading";

export interface TextContent { title: string; body: string; edition: string | null; author: string | null; image?: string | null }
export interface Social { likes: number; liked: boolean; saved: boolean; comments: number }
export interface VideoContent { title: string; source: { kind: "youtube" | "local"; id: string }; social: Social }
export interface Daily { date: string; past: boolean; verse: TextContent | null; video: VideoContent | null; devotional: TextContent | null; prayer: TextContent | null }

export interface Ebd {
  meeting: { id: string; title: string; date: string } | null;
  done: boolean;
  checkin: { enabled: boolean; message: string };
  lessons: { id: string; slot: Slot; title: string; teacher: string | null; baseText: string | null; published: boolean }[];
  attendances: Attendance[];
}
export interface Rating { canRate: boolean; mine: { score: number; comment: string | null } | null }
type VerseLink = { text: string; ref: (Ref & { verse: number | null }) | null };
export interface Lesson {
  id: string; title: string; date: string; slot: Slot; teacher: string | null;
  baseText: VerseLink | null; keyVerses: VerseLink[]; summary: string | null; questions: string[]; challenge: string | null; memoryVerse: string | null;
  materials: { id: string; kind: "FILE" | "LINK"; label: string; url: string | null; fileName: string | null }[];
  challengeDone: boolean; note: string; rating: Rating;
  week: { date: string; references: string[]; done: number; total: number }[];
}
