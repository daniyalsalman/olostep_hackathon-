import { STRATEGIST_STATUSES } from "@avp/shared";
import { z } from "zod";

export const requestStrategistGenerationSchema = z.object({
  /** Reuse this UUID to safely retry the same user action. */
  idempotencyKey: z.uuid(),
});
export type RequestStrategistGenerationInput = z.infer<typeof requestStrategistGenerationSchema>;

export const updateStrategistStatusSchema = z.object({
  status: z.enum(STRATEGIST_STATUSES.filter((status) => status !== "suggested")),
});
export type UpdateStrategistStatusInput = z.infer<typeof updateStrategistStatusSchema>;
