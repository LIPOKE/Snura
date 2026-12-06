import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // bločky (fotky z mobilu, PDF) do 10 MB
    serverActions: { bodySizeLimit: "11mb" },
  },
};

export default nextConfig;
