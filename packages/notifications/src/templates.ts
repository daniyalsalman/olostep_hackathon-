import type { EmailMessage } from "./email";

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

export function invitationEmail(input: {
  to: string;
  workspaceName: string;
  inviterName: string;
  role: string;
  acceptUrl: string;
  expiresAt: Date;
}): EmailMessage {
  const ws = escapeHtml(input.workspaceName);
  const inviter = escapeHtml(input.inviterName);
  const url = escapeHtml(input.acceptUrl);
  const expires = input.expiresAt.toUTCString();
  return {
    to: input.to,
    subject: `${input.inviterName} invited you to ${input.workspaceName}`,
    text: [
      `${input.inviterName} invited you to join "${input.workspaceName}" as ${input.role} on AI Visibility Intelligence.`,
      "",
      `Accept the invitation: ${input.acceptUrl}`,
      "",
      `This link expires ${expires}. If you were not expecting it, you can ignore this email.`,
    ].join("\n"),
    html: `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#111;line-height:1.5">
<p><strong>${inviter}</strong> invited you to join <strong>${ws}</strong> as ${escapeHtml(input.role)} on AI Visibility Intelligence.</p>
<p><a href="${url}" style="display:inline-block;background:#111;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Accept invitation</a></p>
<p style="color:#666;font-size:13px">This link expires ${escapeHtml(expires)}. If you were not expecting it, you can ignore this email.</p>
</body></html>`,
  };
}

export function alertEmail(input: {
  to: string;
  title: string;
  message: string;
  businessName: string | null;
  url: string;
  /** Button label; defaults to the dashboard wording used by alerts. */
  cta?: string;
}): EmailMessage {
  const subject = input.businessName ? `[${input.businessName}] ${input.title}` : input.title;
  const cta = input.cta ?? "Open dashboard";
  return {
    to: input.to,
    subject,
    text: [
      input.title,
      "",
      input.message,
      "",
      `${cta}: ${input.url}`,
      "",
      "Changes are observed in AI model answers and are not proof of cause.",
      "You can change which alerts you receive in notification preferences.",
    ].join("\n"),
    html: `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#111;line-height:1.5">
<p style="font-size:16px"><strong>${escapeHtml(input.title)}</strong></p>
<p>${escapeHtml(input.message)}</p>
<p><a href="${escapeHtml(input.url)}" style="display:inline-block;background:#111;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">${escapeHtml(cta)}</a></p>
<p style="color:#666;font-size:13px">Changes are observed in AI model answers and are not proof of cause. You can change which alerts you receive in notification preferences.</p>
</body></html>`,
  };
}
