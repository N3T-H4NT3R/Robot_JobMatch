import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow LAN devices to load Next.js dev assets when the app is opened by IP.
  allowedDevOrigins: ["192.168.1.*"],
};

export default nextConfig;
