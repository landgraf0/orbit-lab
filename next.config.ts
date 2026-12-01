import type { NextConfig } from "next";

// Static export so the site can be hosted on GitHub Pages.
// PAGES_BASE_PATH is set by the deploy workflow (e.g. "/orbit-lab"); empty locally.
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  basePath,
  images: { unoptimized: true },
};

export default nextConfig;
