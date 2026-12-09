import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Andando com a Bíblia 2027",
    short_name: "Andando com a Bíblia",
    description: "Caminhe pela Palavra com a Lagoinha Alphaville.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#efebe7",
    theme_color: "#112532",
    icons: [
      { src: "/assets/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/assets/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
