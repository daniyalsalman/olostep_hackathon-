import { timingSafeEqual } from "node:crypto";
import { webhookEventSchema } from "./types";

/**
 * Olostep webhooks are not signed (HMAC is listed as "coming soon"). We authenticate them with a
 * high-entropy secret embedded in the webhook URL we register, compared in constant time.
 */
export function verifyWebhookToken(provided: string | null | undefined, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Validates the envelope; `id` is stable across retries and should be used for deduplication. */
export function parseWebhookEvent(body: unknown) {
  const parsed = webhookEventSchema.safeParse(body);
  if (!parsed.success) return null;
  const e = parsed.data;
  return {
    eventId: e.id,
    type: e.object,
    resourceId: e.data.id,
    status: e.data.status ?? null,
  };
}
