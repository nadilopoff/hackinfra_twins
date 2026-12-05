import type { NextConfig } from "next";

// Proxy hacia el backend FastAPI: el navegador llama a /nc-api/* (mismo origen, sin CORS)
// y Next lo reenvía a NUDOCERO_API (por defecto http://localhost:8000/api).
const API = process.env.NUDOCERO_API ?? "http://localhost:8000/api";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/nc-api/:path*", destination: `${API}/:path*` }];
  },
};

export default nextConfig;
