import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-redirect";
import { isPublicPath } from "./auth-paths";

describe("safeNextPath", () => {
  it.each([
    ["/workspaces/abc?tab=members", "/workspaces/abc?tab=members"],
    [null, "/workspaces"],
    ["https://evil.example/phish", "/workspaces"],
    ["//evil.example", "/workspaces"],
    ["/\\evil.example", "/workspaces"],
    ["javascript:alert(1)", "/workspaces"],
  ])("%s -> %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});

describe("isPublicPath", () => {
  it("allows auth pages and callbacks, protects the app", () => {
    expect(isPublicPath("/")).toBe(true);
    expect(isPublicPath("/sign-in")).toBe(true);
    expect(isPublicPath("/auth/callback")).toBe(true);
    expect(isPublicPath("/workspaces")).toBe(false);
    expect(isPublicPath("/sign-in-evil")).toBe(false);
    expect(isPublicPath("/reset-password")).toBe(false);
  });
});
