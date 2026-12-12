import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@avp/config", "@avp/observability", "@avp/shared"],
  // Pino uses worker threads; BullMQ/ioredis load Lua scripts from disk. Neither may be bundled.
  serverExternalPackages: ["pino", "bullmq", "ioredis"],
  poweredByHeader: false,
  typedRoutes: true,
};

export default nextConfig;
