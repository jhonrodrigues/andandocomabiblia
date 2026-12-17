import { View } from "react-native";
import { colors } from "@/lib/theme";
import { T } from "./ui";

export const VerseNote = ({ children, indent = 0 }: { children: string; indent?: number }) => (
  <View style={{ marginLeft: indent, marginBottom: 4, paddingVertical: 6, paddingHorizontal: 10, borderLeftWidth: 3, borderColor: colors.orange, backgroundColor: colors.peach, borderTopRightRadius: 8, borderBottomRightRadius: 8 }}><T size={14}>{children}</T></View>
);
