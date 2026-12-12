import { ROLE_RANK, WORKSPACE_ROLES } from "@avp/shared";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
beforeAll(async () => {
  t = await createTestDatabase();
});
afterAll(() => t.close());

it("app.role_rank() matches the shared ROLE_RANK", async () => {
  for (const role of WORKSPACE_ROLES) {
    const res = await t.client.query<{ rank: number }>(
      "select app.role_rank($1::public.workspace_role) as rank",
      [role],
    );
    expect(res.rows[0]?.rank, role).toBe(ROLE_RANK[role]);
  }
});
