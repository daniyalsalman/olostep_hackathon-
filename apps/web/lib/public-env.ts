import { parseEnv, publicEnvSchema, type PublicEnv } from "@avp/config";

/** Browser-safe variables only (no secrets), so this module may be used by the proxy and tests. */
export function publicEnv(): PublicEnv {
  return parseEnv(publicEnvSchema, process.env);
}
