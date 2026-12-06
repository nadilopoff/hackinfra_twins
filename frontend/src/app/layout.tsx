import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://nudocero-web.vercel.app"),
  title: "nud0 — No elijas una obra, elige una secuencia · El Cortijo / Vespucio Norte",
  description:
    "Gemelo digital determinista para movilidad urbana: mide congestión, traslado de fila (spillback), efecto durante la construcción, secuencia de obras, permisos reales e incentivos de concesión.",
  openGraph: {
    title: "nud0 — Gemelo digital anti-spillback · El Cortijo / Vespucio Norte",
    description:
      "No elijas una obra, elige una secuencia. Simulación CTM multiclase sobre 23 arcos reales de OSM: devuelve 15.700 h-persona/mes y reduce en 98% el daño vial durante la obra.",
    url: "https://nudocero-web.vercel.app",
    siteName: "nud0",
    locale: "es_CL",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "nud0 — No elijas una obra, elige una secuencia",
    description:
      "Gemelo digital determinista para El Cortijo / Vespucio Norte (Hack Infra 2026 · Track 02 Patagónica).",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#0B0C0E] text-[#F3F4F6] font-sans antialiased selection:bg-white/20 selection:text-white">
        {children}
      </body>
    </html>
  );
}
