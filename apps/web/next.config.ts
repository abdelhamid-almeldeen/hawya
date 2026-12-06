import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // `@hawya/shared` is consumed from source (no build step). Next must transpile
  // it because it lives outside the app directory.
  transpilePackages: ["@hawya/shared"],
  // Keep server-only dependencies out of the client bundle.
  serverExternalPackages: ["@supabase/supabase-js", "sharp"],
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
