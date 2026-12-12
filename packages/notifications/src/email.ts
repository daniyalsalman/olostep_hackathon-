import { Resend } from "resend";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export type SendResult = { delivered: true; id: string } | { delivered: false; reason: string };

/** Provider-agnostic sender, so Resend can be swapped or faked in tests. */
export interface EmailSender {
  send(message: EmailMessage): Promise<SendResult>;
}

export function createResendSender(config: { apiKey: string; from: string }): EmailSender {
  const client = new Resend(config.apiKey);
  return {
    async send(message) {
      try {
        const { data, error } = await client.emails.send({ from: config.from, ...message });
        if (error || !data) return { delivered: false, reason: error?.message ?? "unknown error" };
        return { delivered: true, id: data.id };
      } catch (err) {
        return { delivered: false, reason: err instanceof Error ? err.message : "send failed" };
      }
    },
  };
}

/** Used when no provider is configured: reports non-delivery so callers can fall back. */
export const disabledEmailSender: EmailSender = {
  send: async () => ({ delivered: false, reason: "email delivery is not configured" }),
};
