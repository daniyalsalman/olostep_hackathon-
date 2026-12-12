import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
beforeAll(async () => {
  t = await createTestDatabase();
});
afterAll(() => t.close());

it("applies all migrations and provisions a profile on sign-up", async () => {
  const authId = await t.signUp("a@example.com", "Alice");
  const res = await t.client.query<{ email: string; display_name: string }>(
    "select email, display_name from public.users where auth_user_id = $1",
    [authId],
  );
  expect(res.rows).toEqual([{ email: "a@example.com", display_name: "Alice" }]);
});
