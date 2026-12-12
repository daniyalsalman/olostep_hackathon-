import { expect, test } from "@playwright/test";

test("protected pages redirect to sign-in and keep the destination", async ({ page }) => {
  await page.goto("/workspaces?tab=all");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fworkspaces%3Ftab%3Dall$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("password reset page requires a session", async ({ page }) => {
  await page.goto("/reset-password");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Freset-password$/);
});

test("API answers 401 with the error envelope when signed out", async ({ request }) => {
  const res = await request.get("/api/v1/workspaces");
  expect(res.status()).toBe(401);
  expect(await res.json()).toEqual({
    success: false,
    error: { code: "UNAUTHENTICATED", message: "Sign in to continue." },
  });
});

test("sign-up validates input before contacting the auth service", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
});

test("an invalid email link lands on sign-in with an explanation", async ({ page }) => {
  await page.goto("/auth/callback?next=https://evil.example");
  await expect(page).toHaveURL(/\/sign-in\?error=link_invalid$/);
  await expect(page.getByRole("alert").filter({ hasText: "invalid or has expired" })).toBeVisible();
});

test("sign-out rejects GET", async ({ request }) => {
  const res = await request.get("/auth/sign-out", { maxRedirects: 0 });
  expect(res.status()).toBe(405);
});
