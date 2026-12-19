import type { NextConfig } from "next";

// STATIC_EXPORT=1 builds the website as plain files that the Laravel API serves itself
// (one domain, no Node.js on the server). See scripts/build-release.sh.
const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = isStatic
  ? { output: "export", images: { unoptimized: true } }
  : {};

export default nextConfig;
