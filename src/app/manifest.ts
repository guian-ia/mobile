import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Controle Financeiro Pro",
    short_name: "Financeiro Pro",
    description:
      "Plataforma de gestão financeira pessoal com metas, faturas de cartão, recorrências, parcelamentos e reserva de emergência.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0f766e",
    orientation: "portrait",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
