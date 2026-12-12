import { z } from "zod";

/**
 * Every job carries identifiers only (spec Part 9.2): workers load data from PostgreSQL by ID.
 * Never put raw business data or provider responses into Redis payloads.
 */
export const baseJobPayloadSchema = z.object({
  /** ID of the persistent `jobs` row; also used as the BullMQ jobId for idempotency. */
  jobId: z.uuid(),
  workspaceId: z.uuid(),
  initiatedBy: z.uuid().optional(),
  correlationId: z.uuid(),
  requestedAt: z.iso.datetime(),
});
export type BaseJobPayload = z.infer<typeof baseJobPayloadSchema>;

/** Hard cap on serialized payload size, guarding against accidentally enqueuing large blobs. */
export const MAX_PAYLOAD_BYTES = 16 * 1024;

export class PayloadTooLargeError extends Error {
  constructor(public readonly bytes: number) {
    super(`Job payload is ${bytes} bytes; limit is ${MAX_PAYLOAD_BYTES}. Pass record IDs instead.`);
    this.name = "PayloadTooLargeError";
  }
}

export function validatePayload<S extends z.ZodType>(schema: S, payload: unknown): z.infer<S> {
  const parsed = schema.parse(payload);
  const bytes = Buffer.byteLength(JSON.stringify(parsed), "utf8");
  if (bytes > MAX_PAYLOAD_BYTES) throw new PayloadTooLargeError(bytes);
  return parsed;
}
