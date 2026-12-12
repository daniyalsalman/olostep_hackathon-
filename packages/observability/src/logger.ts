import { pino, type DestinationStream, type Logger, type LoggerOptions } from "pino";

/**
 * Paths redacted from every log line. Covers credentials, auth headers and raw provider payloads
 * that may contain customer data. Extend here rather than in call sites.
 */
export const REDACT_PATHS = [
  "password",
  "*.password",
  "apiKey",
  "*.apiKey",
  "token",
  "*.token",
  "accessToken",
  "*.accessToken",
  "refreshToken",
  "*.refreshToken",
  "secret",
  "*.secret",
  "authorization",
  "*.authorization",
  "headers.authorization",
  "*.headers.authorization",
  "headers.cookie",
  "*.headers.cookie",
  'headers["x-api-key"]',
  '*.headers["x-api-key"]',
];

export interface CreateLoggerOptions {
  service: "web" | "worker" | (string & {});
  level?: LoggerOptions["level"];
  destination?: DestinationStream;
}

export function createLogger({
  service,
  level = "info",
  destination,
}: CreateLoggerOptions): Logger {
  const options: LoggerOptions = {
    level,
    base: { service },
    redact: { paths: REDACT_PATHS, censor: "[REDACTED]" },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: { level: (label) => ({ level: label }) },
  };
  return destination ? pino(options, destination) : pino(options);
}

export type { Logger };
