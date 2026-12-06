import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Šnúra",
    short_name: "Šnúra",
    description: "Spoločný kalendár a booking termínov pre tím",
    lang: "sk",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F3EC",
    theme_color: "#15131C",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
