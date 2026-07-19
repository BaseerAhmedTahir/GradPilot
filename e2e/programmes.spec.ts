import { expect, test } from "@playwright/test";

/**
 * M2 flow: profile → programme → assisted requirement extraction (mock LLM in
 * CI) → human verification → manual requirement → ranked dashboard with a
 * specific gap ("24 → need 60 months"), not a generic one.
 */

const email = `m2-${Date.now()}@example.com`;
const password = "m2-test-pass-1";

test.describe.configure({ mode: "serial" });

test("signup and fill profile", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Name").fill("M2 Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });

  await page.goto("/profile");
  await page.getByLabel("Degree").fill("BSc Computer Science");
  await page.getByLabel("Institution").fill("NUST");
  await page.getByLabel("CGPA / Grade").fill("3.42/4.0");
  await page.getByLabel("Graduation year").fill("2021");
  await page.getByLabel("Work experience (months)").fill("24");
  await page.getByRole("button", { name: /Save profile/ }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
});

test("add a programme and extract requirements", async ({ page }) => {
  await login(page);

  await page.goto("/programmes");
  await page.getByRole("button", { name: "Add programme" }).click();
  await page.getByLabel("University *").fill("TU Munich");
  await page.getByLabel("Country *").fill("Germany");
  await page.getByLabel("Programme *").fill("MSc Informatics");
  await page.getByRole("button", { name: "Save programme" }).click();

  // Programme card appears, then open its detail page.
  await expect(
    page.getByRole("link", { name: "MSc Informatics" }),
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: "MSc Informatics" }).click();

  // Assisted extraction (mock provider returns gpa/ielts/degree).
  await page
    .getByLabel("Admissions page URL")
    .fill("https://tum.example/msc-informatics/admissions");
  await page.getByLabel("Admissions text").fill(
    [
      "Admission requirements:",
      "A minimum GPA of 3.0 on a 4.0 scale.",
      "IELTS 7.0 overall, no section below 6.5.",
      "A bachelor's degree in Computer Science or a related field.",
    ].join("\n"),
  );
  await page.getByRole("button", { name: "Extract requirements" }).click();

  await expect(
    page.getByText("Requirements extracted — review and verify each one below."),
  ).toBeVisible({ timeout: 60_000 });

  // Extracted rows are unverified until ticked.
  const unverifiedBadges = page.getByText("Unverified");
  expect(await unverifiedBadges.count()).toBeGreaterThanOrEqual(1);

  // Human-verify the first requirement. click + retrying assertion rather than
  // check(): the checkbox is optimistic but its flip lands in a React
  // transition, which check()'s immediate state assertion can race.
  const verifyBox = page
    .getByRole("checkbox", { name: "I checked this on the page myself" })
    .first();
  await verifyBox.click();
  await expect(verifyBox).toBeChecked({ timeout: 15_000 });
  await expect(page.getByText("Verified").first()).toBeVisible({
    timeout: 15_000,
  });
});

test("manual requirement produces a specific gap on the dashboard", async ({
  page,
}) => {
  await login(page);
  await page.goto("/programmes");
  await page.getByRole("link", { name: "MSc Informatics" }).click();

  // Add a requirement the profile fails: 60 months experience vs 24.
  await page.getByLabel("Requirement kind").click();
  await page.getByRole("option", { name: "experience" }).click();
  await page.getByLabel("Value").fill("60 months");
  await page
    .locator("#req-source")
    .fill("https://tum.example/msc-informatics/admissions");
  await page.getByRole("button", { name: "Add requirement" }).click();

  // The gap appears on the detail page with specific numbers.
  await expect(page.getByText(/24 → need 60 months/).first()).toBeVisible({
    timeout: 60_000,
  });

  // And on the dashboard's unified list with a fit score present.
  await page.goto("/dashboard");
  await expect(page.getByText(/24 → need 60 months/).first()).toBeVisible();
  await expect(
    page.getByRole("link", { name: "MSc Informatics" }).first(),
  ).toBeVisible();
});

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}
