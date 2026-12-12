import { describe, expect, it } from "vitest";
import { requestStrategistGenerationSchema, updateStrategistStatusSchema } from "./recommendations";

describe("strategist request schemas", () => {
  it("requires a UUID idempotency key and permits only customer-managed statuses", () => {
    expect(
      requestStrategistGenerationSchema.safeParse({ idempotencyKey: "not-a-uuid" }).success,
    ).toBe(false);
    expect(updateStrategistStatusSchema.safeParse({ status: "suggested" }).success).toBe(false);
    expect(updateStrategistStatusSchema.safeParse({ status: "approved" }).success).toBe(true);
    expect(
      updateStrategistStatusSchema.safeParse({ status: "completed", extra: true }).success,
    ).toBe(true);
  });
});
