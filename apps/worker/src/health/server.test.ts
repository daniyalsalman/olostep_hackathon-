import { describe, expect, it } from "vitest";
import { runHealthChecks } from "./server";

describe("runHealthChecks", () => {
  it("is ok when all checks pass", async () => {
    const report = await runHealthChecks([{ name: "redis", check: async () => true }]);
    expect(report.status).toBe("ok");
    expect(report.checks).toEqual({ redis: "ok" });
  });

  it("is degraded when a check fails or throws", async () => {
    const report = await runHealthChecks([
      { name: "redis", check: async () => false },
      {
        name: "db",
        check: async () => {
          throw new Error("down");
        },
      },
    ]);
    expect(report.status).toBe("degraded");
    expect(report.checks).toEqual({ redis: "fail", db: "fail" });
  });

  it("fails a check that never settles instead of hanging", async () => {
    const report = await runHealthChecks(
      [{ name: "redis", check: () => new Promise<boolean>(() => {}) }],
      50,
    );
    expect(report).toMatchObject({ status: "degraded", checks: { redis: "fail" } });
  });
});
