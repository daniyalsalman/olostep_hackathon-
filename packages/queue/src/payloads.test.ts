import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { baseJobPayloadSchema, PayloadTooLargeError, validatePayload } from "./payloads";

const base = () => ({
  jobId: randomUUID(),
  workspaceId: randomUUID(),
  correlationId: randomUUID(),
  requestedAt: new Date().toISOString(),
});

describe("validatePayload", () => {
  it("accepts a minimal base payload", () => {
    expect(validatePayload(baseJobPayloadSchema, base())).toMatchObject({
      workspaceId: expect.any(String),
    });
  });

  it("rejects payloads without a workspace", () => {
    const { workspaceId: _omit, ...rest } = base();
    expect(() => validatePayload(baseJobPayloadSchema, rest)).toThrow();
  });

  it("rejects oversized payloads", () => {
    const schema = baseJobPayloadSchema.extend({ blob: z.string() });
    expect(() => validatePayload(schema, { ...base(), blob: "x".repeat(20_000) })).toThrow(
      PayloadTooLargeError,
    );
  });
});
