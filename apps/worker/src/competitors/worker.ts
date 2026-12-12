import type { Database } from "@avp/database";
import { OlostepClient } from "@avp/olostep";
import type { ConnectionOptions } from "bullmq";
import type { Logger } from "pino";
import { olostepUsageRecorder } from "../jobs/olostep-usage";
import { startQueueWorker } from "../jobs/queue-worker";
import { runCompetitorDiscovery } from "./processor";

export function startCompetitorDiscoveryWorker(opts: {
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
    queue: "external-research",
    connection: opts.connection,
    log: opts.log,
    process: (input, log) => runCompetitorDiscovery({ db: opts.db, olostep, log }, input),
  });
}
