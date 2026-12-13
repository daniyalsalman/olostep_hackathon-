import type { Database } from "@avp/database";
import { OlostepClient } from "@avp/olostep";
import type { ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { olostepUsageRecorder } from "../jobs/olostep-usage";
import { startQueueWorker } from "../jobs/queue-worker";
import { runOlostepOperation } from "./processor";

export function startOlostepOperationWorker(opts: {
  connection: ConnectionOptions;
  db: Database;
  olostepApiKey: string;
  log: Logger;
}) {
  const olostep = new OlostepClient({
    apiKey: opts.olostepApiKey,
    onUsage: olostepUsageRecorder(opts.db, opts.log),
  });
  return startQueueWorker({
    queue: "olostep-operations",
    connection: opts.connection,
    log: opts.log,
    concurrency: 2,
    lockDuration: 360_000,
    process: (input, log) =>
      runOlostepOperation({ db: opts.db, olostep, log }, input),
  });
}
