import { AsyncLocalStorage } from "node:async_hooks";

/** The job currently being processed, so shared clients can attribute usage without IDs in calls. */
export const jobContext = new AsyncLocalStorage<{ jobId: string; workspaceId: string }>();
