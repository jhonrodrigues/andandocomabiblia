import Svg, { Path } from "react-native-svg";
import { colors } from "@/lib/theme";

// Mesmos traços de src/components/ui/Icon.tsx no site.
const PATHS = {
  people: "M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m17 0v-2a4 4 0 0 0-3-4M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm6-8a4 4 0 0 1 0 8",
  home: "M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  book: "M12 6a7 7 0 0 0-9-2v15a7 7 0 0 1 9 2 7 7 0 0 1 9-2V4a7 7 0 0 0-9 2v15",
  cal: "M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2",
  ebd: "M3 21h18M5 21V10l7-5 7 5v11m-9 0v-5h4v5m-2-16V2m-2 1h4",
  chart: "M3 3v18h18M7 16v-4m5 4V8m5 8V5",
  bell: "M5 16h14l-2-2V9a5 5 0 0 0-10 0v5zm5 3a2 2 0 0 0 4 0",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 8a8 6 0 0 1 16 0",
  play: "M8 5v14l12-7z",
  leaf: "M12 21v-8m0 4C5 17 4 13 4 9c4 0 8 2 8 8zm0-4c0-7 3-10 9-10 0 6-3 10-9 10z",
  next: "m9 6 6 6-6 6",
  back: "M20 12H4m7-7-7 7 7 7",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  check: "m4 12 5 5L20 6",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-14v5l3 2",
  flame: "M12 22c-4 0-7-3-7-7 0-3 2-5 4-7 0 3 2 3 2 3 2-2 3-5 2-9 5 4 6 9 6 13 0 4-3 7-7 7z",
  award: "M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm-3-1-2 8 5-2 5 2-2-8",
  pin: "M12 22S5 16 5 10a7 7 0 0 1 14 0c0 6-7 12-7 12zm0-10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  save: "M6 3h12v18l-6-4-6 4z",
  share: "M12 16V3m-4 4 4-4 4 4M6 11H4v10h16V11h-2",
  photo: "M4 4h16v16H4zM7 16l4-5 3 3 2-2 4 4M15 8h.01",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 6a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  heart: "M12 20.5S3.5 15 3.5 9A4.5 4.5 0 0 1 12 6.8 4.5 4.5 0 0 1 20.5 9c0 6-8.5 11.5-8.5 11.5z",
  comment: "M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z",
  close: "M6 6l12 12M18 6 6 18",
  down: "m6 9 6 6 6-6",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, color = colors.navy, fill = "none", stroke = 1.75 }: { name: IconName; size?: number; color?: string; fill?: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={PATHS[name]} />
    </Svg>
  );
}
