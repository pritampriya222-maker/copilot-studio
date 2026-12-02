import type { NextConfig } from "next";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:5150";

// Dev only: Next blocks dev-server requests (including the hot-reload websocket) from any
// origin other than localhost. These patterns allow opening the site from another device on
// the same network (private IPv4 ranges and *.local names). Add more with
// ALLOWED_DEV_ORIGINS="host1,host2". Has no effect on production builds.
const allowedDevOrigins = [
  "192.168.*.*",
  "10.*.*.*",
  "172.*.*.*",
  "*.local",
  ...(process.env.ALLOWED_DEV_ORIGINS?.split(",").map((s) => s.trim()).filter(Boolean) ?? []),
];

const nextConfig: NextConfig = {
  allowedDevOrigins,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
