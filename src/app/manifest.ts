import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Veylora",
    short_name: "Veylora",
    description: "A thoughtful, local-first home for your series collection.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#10110f",
    theme_color: "#10110f",
    icons: [
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
