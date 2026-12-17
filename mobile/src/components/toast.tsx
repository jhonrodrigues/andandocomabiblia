import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "expo-router";
import { AccessibilityInfo, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/lib/theme";
import { T } from "./ui";

const ToastContext = createContext<(message: string) => void>(() => undefined);
export const useToast = () => use(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const insets = useSafeAreaInsets();
  const path = usePathname();
  // Em tela cheia o rodapé tem os controles: o aviso sobe, como no site.
  const place = path === "/video" || path === "/devocional/hoje" ? { top: 68 + insets.top } : { bottom: 78 + insets.bottom };
  const show = useCallback((m: string) => {
    setMessage(m);
    AccessibilityInfo.announceForAccessibility(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 3600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastContext value={show}>
      {children}
      {message ? (
        <View pointerEvents="none" style={{ position: "absolute", left: 15, right: 15, alignItems: "center", ...place }}>
          <View style={{ backgroundColor: colors.navy, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 16 }}><T size={14} color="#fff">{message}</T></View>
        </View>
      ) : null}
    </ToastContext>
  );
}
