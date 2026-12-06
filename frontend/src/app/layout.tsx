import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

// Dominio público: NEXT_PUBLIC_SITE_URL, o el de producción del proyecto Vercel donde se despliegue.
const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "https://nudocero.vercel.app"
).replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "nud0 — No elijas una obra, elige una secuencia",
  description:
    "Gemelo digital para cualquier nudo con congestión: mide la fila, si el taco se traslada a otra calle, el costo durante la obra, la secuencia de obras, permisos e incentivos de la concesión. Caso piloto: El Cortijo / Vespucio Norte.",
  openGraph: {
    title: "nud0 — Gemelo digital de nudos viales · Caso piloto El Cortijo",
    description:
      "No elijas una obra, elige una secuencia. Gemelo digital para cualquier nudo con congestión (caso piloto: El Cortijo / Vespucio Norte): compara alternativas con la misma demanda, incluido el costo durante la obra.",
    url: SITE_URL,
    siteName: "nud0",
    locale: "es_CL",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "nud0 — No elijas una obra, elige una secuencia",
    description:
      "Gemelo digital para cualquier nudo con congestión. Caso piloto: El Cortijo / Vespucio Norte.",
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
