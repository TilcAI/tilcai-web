import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Parallax layers use quality 85; the office tower uses 88.
  images: { qualities: [75, 85, 88] },
  // English is the default language; stable aliases use permanent redirects.
  async redirects() {
    return [
      { source: "/", destination: "/en", permanent: true },
      { source: "/:lang/estado-construccion", destination: "/:lang/roadmap", permanent: true },
      { source: "/estado-construccion", destination: "/es/roadmap", permanent: true },
      { source: "/roadmap", destination: "/en/roadmap", permanent: true },
    ];
  },
  async rewrites() {
    return {
      // Tracked links (docs/link-analytics.md): QR codes are printed uppercase (`/R/RL01-Q`) and
      // rewrite sources match case-insensitively, so every casing reaches src/app/r/[code].
      beforeFiles: [{ source: "/r/:code", destination: "/r/:code" }],
      afterFiles: [
        { source: "/demo", destination: "/es/demo" },
        { source: "/aliados", destination: "/es/aliados" },
        { source: "/roller", destination: "/es/roller" },
      ],
      fallback: [],
    };
  },
};

export default nextConfig;
