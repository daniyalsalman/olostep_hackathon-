import "server-only";
import { parseEnv, webServerEnvSchema, type WebServerEnv } from "@avp/config";

let cached: WebServerEnv | undefined;

/**
 * Server env, validated on first use rather than at import so that `next build` does not require
 * runtime secrets. Never import this module from client components.
 */
export function serverEnv(): WebServerEnv {
  cached ??= parseEnv(webServerEnvSchema, process.env);
  return cached;
}
