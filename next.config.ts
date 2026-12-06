import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // písmo s diakritikou pre PDF podklady (číta sa zo súboru na serveri)
  outputFileTracingIncludes: { "/**": ["./src/assets/fonts/**"] },
  // docxtemplater/pizzip nebalíme – bežia len na serveri
  serverExternalPackages: ["docxtemplater", "pizzip", "@pdf-lib/fontkit"],
  experimental: {
    // bločky (fotky z mobilu, PDF) do 10 MB
    serverActions: { bodySizeLimit: "11mb" },
  },
};

export default nextConfig;
