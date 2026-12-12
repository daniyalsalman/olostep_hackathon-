import type { Database } from "@avp/database";
import { OlostepClient } from "@avp/olostep";
import type { ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { olostepUsageRecorder } from "../jobs/olostep-usage";
import { startQueueWorker } from "../jobs/queue-worker";
import { runBusinessResearch } from "./processor";

export function startBusinessResearchWorker(opts: {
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
    queue: "business-research",
    connection: opts.connection,
    log: opts.log,
    process: (input, log) => runBusinessResearch({ db: opts.db, olostep, log }, input),
  });
}
