import { Image } from "expo-image";
import * as Sharing from "expo-sharing";
import { useRef, useState } from "react";
import { PixelRatio, useWindowDimensions, View, type ViewInstance } from "react-native";
import { captureRef } from "react-native-view-shot";
import { useToast } from "@/components/toast";
import { Actions, Btn, Chip, T } from "@/components/ui";
import { useAction } from "@/lib/api";
import { colors } from "@/lib/theme";
import type { TextContent } from "@/lib/types";

export function VerseArt({ verse }: { verse: Pick<TextContent, "body" | "title" | "edition"> }) {
  const toast = useToast();
  const art = useRef<ViewInstance>(null);
  const [orange, setOrange] = useState(false);
  const [story, setStory] = useState(false);
  const [logo, setLogo] = useState(false);
  const [measurement, setMeasurement] = useState<{ key: string; height: number }>();
  const { busy, run } = useAction();
  const width = Math.min(useWindowDimensions().width - 30, story ? 265 : 330);
  const height = Math.round(width * (story ? 16 / 9 : 5 / 4));
  const u = width / 1080; // medidas da arte em pixels do arquivo final
  const ink = orange ? colors.navy : colors.cream;
  const size = (verse.body.length > 320 ? 46 : verse.body.length > 160 ? 62 : 86) * u;
  const label = verse.edition ? `${verse.title} (${verse.edition})` : verse.title;
  const layoutKey = `${width}:${height}:${verse.body}`;
  const measured = measurement?.key === layoutKey;
  const tooLong = measured && measurement.height > height - 470 * u;

  const exportArt = (share: boolean) => run(async () => {
    try {
      const px = PixelRatio.get();
      const uri = await captureRef(art, { format: "png", width: 1080 / px, height: (story ? 1920 : 1350) / px });
      if (share) return await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: label });
      // Sob demanda: o Expo Go pode não trazer este módulo, e a tela precisa abrir mesmo assim.
      const { Asset, requestPermissionsAsync } = await import("expo-media-library");
      if (!(await requestPermissionsAsync(true, ["photo"])).granted) return toast("Libere o acesso às fotos nos ajustes para salvar a imagem.");
      await Asset.create(uri);
      toast("Imagem salva nas suas fotos.");
    } catch {
      toast("Não foi possível gerar a imagem.");
    }
  });

  return (
    <View style={{ gap: 18 }}>
      <View style={{ alignSelf: "center", borderRadius: 20, overflow: "hidden" }}>
        <View ref={art} collapsable={false} style={{ width, height, overflow: "hidden", justifyContent: "space-between", padding: 85 * u, backgroundColor: orange ? colors.orange : colors.navy }}>
          {[410, 520].map((r) => <View key={r} style={{ position: "absolute", left: (1040 - r) * u, top: height - (85 + r) * u, width: 2 * r * u, height: 2 * r * u, borderRadius: r * u, borderWidth: 1, borderColor: orange ? "#11253235" : "#fffdfb35" }} />)}
          <View style={{ alignSelf: "flex-start", paddingHorizontal: 20 * u, paddingVertical: 35 * u, borderRadius: 25 * u, backgroundColor: colors.cream }}>
            <Image source={require("../../assets/marca.png")} onLoadEnd={() => setLogo(true)} style={{ width: 309 * u, height: 98 * u }} contentFit="contain" accessibilityLabel="Andando com a Bíblia" />
          </View>
          <T key={layoutKey} onLayout={(event) => setMeasurement({ key: layoutKey, height: event.nativeEvent.layout.height })} allowFontScaling={false} size={size} weight="700" color={ink} style={{ flexShrink: 0, lineHeight: size * 1.2, letterSpacing: size * -0.03 }}>“{verse.body}”</T>
          <T allowFontScaling={false} size={43 * u} weight="700" color={ink} style={{ lineHeight: 54 * u }}>{label}</T>
        </View>
      </View>
      <View style={{ gap: 15 }}>
        <View style={{ gap: 8 }}><T weight="700">Cor</T><View style={{ flexDirection: "row", gap: 6 }}><Chip on={!orange} onPress={() => setOrange(false)}>Azul</Chip><Chip on={orange} onPress={() => setOrange(true)}>Laranja</Chip></View></View>
        <View style={{ gap: 8 }}><T weight="700">Formato</T><View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}><Chip on={!story} onPress={() => setStory(false)}>Feed 1080 × 1350</Chip><Chip on={story} onPress={() => setStory(true)}>Stories 1080 × 1920</Chip></View></View>
        {tooLong ? <T accessibilityRole="alert">O trecho é longo para este formato. Selecione menos versículos ou escolha Stories.</T> : null}
        <Actions><Btn icon="share" disabled={busy || !logo || !measured || tooLong} onPress={() => void exportArt(true)}>Compartilhar</Btn><Btn kind="secondary" disabled={busy || !logo || !measured || tooLong} onPress={() => void exportArt(false)}>Baixar PNG</Btn></Actions>
      </View>
    </View>
  );
}
