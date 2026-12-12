import type { Database } from "@avp/database";
import type { ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { startQueueWorker } from "../jobs/queue-worker";
import { runStrategistAnalysis } from "./processor";

export function startStrategistWorker(opts: {
  connection: ConnectionOptions;
  db: Database;
  log: Logger;
}) {
  return startQueueWorker({
    queue: "agent-analysis",
    connection: opts.connection,
    log: opts.log,
    process: (input, log) => runStrategistAnalysis({ db: opts.db, log }, input),
  });
}
