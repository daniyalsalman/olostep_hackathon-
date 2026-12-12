import { NOTIFICATION_TYPES } from "@avp/shared";
import { z } from "zod";

export const markNotificationsReadSchema = z.object({
  /** Omit to mark every unread notification in the workspace as read. */
  ids: z.array(z.uuid()).min(1).max(100).optional(),
});
export type MarkNotificationsReadInput = z.infer<typeof markNotificationsReadSchema>;

export const notificationPreferencesSchema = z.object({
  preferences: z
    .array(z.object({ type: z.enum(NOTIFICATION_TYPES), inApp: z.boolean(), email: z.boolean() }))
    .min(1)
    .max(NOTIFICATION_TYPES.length),
});
export type NotificationPreferencesInput = z.infer<typeof notificationPreferencesSchema>;

export const alertSettingsSchema = z.object({
  enabled: z.boolean(),
  minSample: z.number().int().min(5).max(1000),
  /** Absolute change in a rate, as a fraction (0.1 = 10 percentage points). */
  changePoints: z.number().min(0.01).max(1),
});
export type AlertSettingsBody = z.infer<typeof alertSettingsSchema>;
