import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Poker Turnier",
    short_name: "Poker",
    description: "Spieltage, Ranglisten und Turnier-Timer unserer Pokerrunde",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#07110c",
    theme_color: "#07110c",
    lang: "de",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
