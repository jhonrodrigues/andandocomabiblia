// Mesmas cores de src/styles/prototype.css no site.
export const colors = {
  navy: "#112532", orange: "#e0680e", paper: "#efebe7", cream: "#fffdfb", slate: "#525c65", peach: "#f6dbc4",
  line: "#11253224", onOrange: "#14212a", label: "#ffc397", rust: "#8a3a00", verseNumber: "#a64500", errorBg: "#fbe3d3", track: "#e6dfd7",
};

/** O React Native não escolhe o arquivo pela espessura: cada peso é uma família. */
export const fonts = { "400": "FunnelDisplay_400Regular", "600": "FunnelDisplay_600SemiBold", "700": "FunnelDisplay_700Bold" } as const;
export type Weight = keyof typeof fonts;
