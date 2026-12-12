import type { Database } from "@avp/database";
import type { ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { startQueueWorker } from "../jobs/queue-worker";
import { runReportGeneration } from "./processor";

export function startReportWorker(opts: {
  connection: ConnectionOptions;
  db: Database;
  log: Logger;
}) {
  return startQueueWorker({
    queue: "reporting",
    connection: opts.connection,
    log: opts.log,
    process: (input, log) => runReportGeneration({ db: opts.db, log }, input),
  });
}
