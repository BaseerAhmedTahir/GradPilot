import { expect, test } from "@playwright/test";

const password = "test-password-123";

test.describe.configure({ mode: "serial" });

const email = `e2e-${Date.now()}@example.com`;

test("landing page links to login and signup", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "GradPilot" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign up" })).toBeVisible();
});

test("visiting the app while logged out redirects to login", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("signup creates an account and lands on the dashboard", async ({
  page,
}) => {
  await page.goto("/signup");
  await page.getByLabel("Name").fill("E2E Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
  await expect(
    page.getByRole("heading", { name: "Dashboard" }),
  ).toBeVisible();
});

test("login with wrong password shows an error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();

  // Scoped to the text itself: role=alert also matches Next.js's route announcer.
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("login, protected shell, and sign out", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
  // Sidebar nav is present. exact: true — the dashboard also renders links
  // whose names contain these words (e.g. "Upload documents").
  await expect(
    page.getByRole("link", { name: "Documents", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Programmes", exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 30_000 });
});
