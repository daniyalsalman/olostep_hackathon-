import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, apiFetch } from "./client";

const respond = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe("apiFetch", () => {
  it("unwraps success", async () => {
    vi.stubGlobal("fetch", respond(200, { success: true, data: [1, 2] }));
    await expect(apiFetch("/api/v1/workspaces")).resolves.toEqual([1, 2]);
  });

  it("throws the server error code and issues", async () => {
    vi.stubGlobal(
      "fetch",
      respond(400, {
        success: false,
        error: {
          code: "VALIDATION_FAILED",
          message: "bad",
          issues: [{ path: "name", message: "x" }],
        },
      }),
    );
    await expect(apiFetch("/api/v1/workspaces")).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      status: 400,
      issues: [{ path: "name", message: "x" }],
    });
  });

  it("maps network failures and non-JSON responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(apiFetch("/api/v1/me")).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 502 })));
    const err = await apiFetch("/api/v1/me").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ code: "INTERNAL_ERROR", status: 502 });
  });
});
