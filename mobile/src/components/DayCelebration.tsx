import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from "react-native";
import { colors } from "@/lib/theme";
import { T } from "./ui";

const COLORS = [colors.orange, colors.peach, "#588157", "#60a5fa", "#e8a33d"];

/** Confete ao concluir o dia. Some sozinho e não bloqueia toques; o aviso (toast) já fala com leitores de tela. */
export function DayCelebration({ reduced }: { reduced: boolean }) {
  const { width, height } = useWindowDimensions();
  const [time] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(time, { toValue: 1, duration: 3200, easing: Easing.linear, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [time]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: "hidden", alignItems: "center", justifyContent: "center" }]}>
      {reduced ? null : Array.from({ length: 40 }, (_, i) => {
        const range = { inputRange: [((i * 7) % 40) * 0.007, 0.7 + ((i * 7) % 40) * 0.007], extrapolate: "clamp" as const };
        return <Animated.View key={i} style={{ position: "absolute", top: -20, left: (((i * 37) % 100) / 100) * width, width: 9, height: 15, borderRadius: 2, backgroundColor: COLORS[i % COLORS.length], transform: [{ translateY: time.interpolate({ ...range, outputRange: [0, height + 40] }) }, { rotate: time.interpolate({ ...range, outputRange: ["0deg", "720deg"] }) }] }} />;
      })}
      <Animated.View style={{ alignItems: "center", gap: 8, paddingVertical: 22, paddingHorizontal: 28, borderRadius: 23, backgroundColor: colors.navy, opacity: time.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] }) }}>
        <T size={54} style={{ lineHeight: 66 }}>🏅</T>
        <T size={20} weight="700" color={colors.cream}>Leitura do dia concluída!</T>
      </Animated.View>
    </View>
  );
}
