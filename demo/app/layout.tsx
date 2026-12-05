import type { Metadata } from "next";
import "./globals.css";

// Sin next/font/google a propósito: el build y la demo de mesa tienen que funcionar sin internet.
export const metadata: Metadata = {
  title: "NudoCero · Gemelo digital El Cortijo",
  description: "No elijas una obra, elige una secuencia. Gemelo digital del nudo Vespucio Norte / El Cortijo.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-CL">
      <body className="antialiased">{children}</body>
    </html>
  );
}
