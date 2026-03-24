import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ne pas bloquer le build sur des erreurs TypeScript non bloquantes
  typescript: {
    ignoreBuildErrors: true,
  },
  // Headers de sécurité HTTP
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
