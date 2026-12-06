import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://nudocero.vercel.app"),
  title: "nud0 — No elijas una obra, elige una secuencia · El Cortijo / Vespucio Norte",
  description:
    "Gemelo digital determinista para movilidad urbana: mide congestión, traslado de fila (spillback), efecto durante la construcción, secuencia de obras, permisos reales e incentivos de concesión.",
  openGraph: {
    title: "nud0 — Gemelo digital determinista · El Cortijo / Vespucio Norte",
    description:
      "No elijas una obra, elige una secuencia. Gemelo digital para cualquier nudo con congestión (caso piloto: El Cortijo / Vespucio Norte): compara alternativas con la misma demanda, incluido el costo durante la obra.",
    url: "https://nudocero.vercel.app",
    siteName: "nud0",
    locale: "es_CL",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "nud0 — No elijas una obra, elige una secuencia",
    description:
      "Gemelo digital determinista para El Cortijo / Vespucio Norte (Hack Infra Futuro 2026 · Track 02 Patagónica).",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-CL" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[var(--canvas)] text-[var(--ink)] font-sans antialiased selection:bg-[#4c5cc8]/35 selection:text-white">
        {children}
      </body>
    </html>
  );
}
