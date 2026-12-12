import { describe, expect, it } from "vitest";
import { disabledEmailSender } from "./email";
import { invitationEmail } from "./templates";

describe("invitationEmail", () => {
  it("escapes user-controlled values in HTML", () => {
    const msg = invitationEmail({
      to: "a@b.co",
      workspaceName: '<script>alert("x")</script>',
      inviterName: "Eve & Co",
      role: "viewer",
      acceptUrl: "https://app.example/invite/abc",
      expiresAt: new Date("2030-01-01T00:00:00Z"),
    });
    expect(msg.html).not.toContain("<script>");
    expect(msg.html).toContain("&lt;script&gt;");
    expect(msg.html).toContain("Eve &amp; Co");
    expect(msg.text).toContain("https://app.example/invite/abc");
  });

  it("disabled sender reports non-delivery", async () => {
    expect(await disabledEmailSender.send({ to: "a", subject: "s", html: "", text: "" })).toEqual({
      delivered: false,
      reason: "email delivery is not configured",
    });
  });
});
