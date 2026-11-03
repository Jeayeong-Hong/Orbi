import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@orbi/ui"],
  poweredByHeader: false,
  reactStrictMode: true,
};

export default config;
