import { describe, expect, it } from "vitest";
import { authErrorMessage, resetPasswordSchema, signUpSchema } from "./schemas";

describe("auth schemas", () => {
  it("normalizes email and enforces password length", () => {
    expect(signUpSchema.parse({ email: " A@B.CO ", password: "12345678" }).email).toBe("a@b.co");
    expect(signUpSchema.safeParse({ email: "a@b.co", password: "short" }).success).toBe(false);
  });

  it("requires matching passwords on reset", () => {
    const r = resetPasswordSchema.safeParse({ password: "12345678", confirm: "12345679" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["confirm"]);
  });

  it("maps credential errors without revealing account existence", () => {
    expect(authErrorMessage({ code: "invalid_credentials", message: "x" })).toBe(
      "Incorrect email or password.",
    );
    expect(authErrorMessage({ message: "boom", status: 503 })).toMatch(/unavailable/);
  });
});
