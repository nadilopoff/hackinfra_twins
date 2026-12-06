import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname),
  // Proxy same-origin hacia la API: el backend solo admite CORS desde nudocero.vercel.app,
  // así que localhost, previews de Vercel o una IP de LAN en la mesa quedarían bloqueados.
  async rewrites() {
    const envUrl = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
    const target = (
      process.env.API_PROXY_TARGET ||
      (/^https?:\/\//i.test(envUrl) ? envUrl : "https://nudocero-api.vercel.app")
    ).replace(/\/+$/, "");
    return [{ source: "/backend/:path*", destination: `${target}/:path*` }];
  },
};

export default nextConfig;
