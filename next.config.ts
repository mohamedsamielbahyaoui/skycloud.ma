import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fichiers lus à l'exécution que le traceur ne détecte pas seul (schéma SQL, marques)
  outputFileTracingIncludes: { "/**": ["./db/schema.sql", "./public/brands/**"] },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  // Chargeur maison : les photos de l'administration (/media/…) ne passent pas par l'optimiseur (voir le fichier)
  images: { formats: ["image/avif", "image/webp"], minimumCacheTTL: 86400, loader: "custom", loaderFile: "./src/lib/image-loader.ts" },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // Next.js insère des scripts et styles en ligne ; aucun script tiers n'est autorisé
              `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "connect-src 'self'",
              "frame-src https://maps.google.com https://www.google.com",
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self'",
              "object-src 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
