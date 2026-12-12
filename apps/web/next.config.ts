import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@avp/config", "@avp/observability", "@avp/shared"],
  // Pino uses worker threads and must not be bundled.
  serverExternalPackages: ["pino"],
  poweredByHeader: false,
  typedRoutes: true,
};

export default nextConfig;
