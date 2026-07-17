import path from "node:path";
import { expect, test } from "@playwright/test";

/**
 * M1 flow end-to-end with the deterministic mock LLM provider (LLM_PROVIDER=mock):
 * signup → upload a CV → review extracted facts → confirm → profile populated.
 *
 * The mock returns fixed facts (degree, institution, cgpa, grad_year), so this
 * asserts the plumbing — upload, parse, redact, persist, review, confirm — not
 * model judgement quality, exactly as the testing strategy requires.
 */

// Playwright transpiles specs to CommonJS, so __dirname is available here
// (import.meta is not).
const CV = path.join(__dirname, "fixtures", "test-cv.docx");

const email = `docs-${Date.now()}@example.com`;
const password = "docs-test-pass-1";

test.describe.configure({ mode: "serial" });

test("signup, upload CV, review and confirm facts, profile is populated", async ({
  page,
}) => {
  // Sign up
  await page.goto("/signup");
  await page.getByLabel("Name").fill("Docs Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });

  // Upload a CV
  await page.goto("/documents");
  await page.locator('input[name="file"]').setInputFiles(CV);
  await page.getByLabel("Document type").click();
  await page.getByRole("option", { name: "CV / Résumé" }).click();
  await page.getByRole("button", { name: /Upload & extract/ }).click();

  // Facts appear for review (from the mock provider). Each value also appears
  // inside its source snippet, so scope to the first match.
  await expect(page.getByText("BSc Computer Science").first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("3.42/4.0").first()).toBeVisible();
  // Needs-review state before confirming
  await expect(page.getByText("Needs review").first()).toBeVisible();

  // Confirm every extracted fact to the profile
  const confirmButtons = page.getByRole("button", { name: /Confirm to profile/ });
  const count = await confirmButtons.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    // The list shrinks as each confirm re-renders; always click the first.
    await page.getByRole("button", { name: /Confirm to profile/ }).first().click();
    await expect(page.getByRole("button", { name: /Confirm to profile/ })).toHaveCount(
      count - i - 1,
      { timeout: 15_000 },
    );
  }

  // Profile now reflects the confirmed facts
  await page.goto("/profile");
  await expect(page.getByLabel("Degree")).toHaveValue("BSc Computer Science");
  await expect(page.getByLabel("CGPA / Grade")).toHaveValue("3.42/4.0");
  await expect(page.getByLabel("Graduation year")).toHaveValue("2021");
});

test("manual profile editor persists edits", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });

  await page.goto("/profile");
  await page.getByLabel("Work experience (months)").fill("24");
  await page.getByRole("button", { name: /Save profile/ }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Work experience (months)")).toHaveValue("24");
});
