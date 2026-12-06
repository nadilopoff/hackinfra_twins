import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

// Fuentes autohospedadas por next/font (se descargan en el build): sin petición externa en runtime,
// así una red colgada (wifi sin salida o portal cautivo) no bloquea el primer render.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  variable: "--font-jetbrains",
});
const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
  variable: "--font-space",
});

export const metadata: Metadata = {
  title: "NudoCero · Digital Twin Anti-Spillback | El Cortijo – Vespucio Norte",
  description:
    "Gemelo digital determinista para movilidad urbana: mide congestión, spillback, efecto durante construcción, Plan de Refuerzo, Payback Vial, permisos e incentivos de concesión.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`dark ${inter.variable} ${mono.variable} ${display.variable}`}>
      <body className="bg-[#080B11] text-slate-100 font-sans antialiased selection:bg-cyan-500/30 selection:text-cyan-100">
        {children}
      </body>
    </html>
  );
}
