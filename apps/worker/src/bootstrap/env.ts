import { parseEnv, workerEnvSchema, type WorkerEnv } from "@avp/config";

export function loadEnv(source: NodeJS.ProcessEnv = process.env): WorkerEnv {
  return parseEnv(workerEnvSchema, source);
}
