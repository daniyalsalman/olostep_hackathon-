import "server-only";
import { createLogger } from "@avp/observability";

export const logger = createLogger({
  service: "web",
  level: (process.env.LOG_LEVEL as "info" | undefined) ?? "info",
});
