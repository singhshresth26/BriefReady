import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  experimental: { turbopackPluginRuntimeStrategy: "workerThreads" },
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
};
export default config;
