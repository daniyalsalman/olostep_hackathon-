import "server-only";
import { createResendSender, disabledEmailSender, type EmailSender } from "@avp/notifications";
import { serverEnv } from "./env";

let sender: EmailSender | undefined;

export function getEmailSender(): EmailSender {
  if (!sender) {
    const env = serverEnv();
    sender =
      env.RESEND_API_KEY && env.EMAIL_FROM
        ? createResendSender({ apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM })
        : disabledEmailSender;
  }
  return sender;
}
