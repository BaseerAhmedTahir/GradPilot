import { expect, test, type Page } from "@playwright/test";

/**
 * M3 flow: the IELTS module end-to-end with deterministic backends
 * (LLM_PROVIDER=mock, ASR_PROVIDER=mock in CI).
 *
 * - Reading drill: start → answer (one deliberate mistake) → deterministic
 *   marking → band + per-item review.
 * - Writing Task 2: essay → mock examiner → four criterion bands (6.5/6/6.5/6
 *   → section band 6) + overall comment.
 * - Speaking Part 1: upload-fallback recording → mock ASR transcript → three
 *   criterion bands, pronunciation explicitly not assessed.
 */

const email = `m3-${Date.now()}@example.com`;
const password = "m3-test-pass-1";

test.describe.configure({ mode: "serial" });

test("signup and see the IELTS hub", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Name").fill("M3 Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });

  await page.goto("/ielts");
  // Seeded content is visible per skill.
  await expect(page.getByText("The Quiet Rise of Urban Beekeeping")).toBeVisible();
  await expect(page.getByText("Remote work and cities")).toBeVisible();
  await expect(page.getByText("Daily routine")).toBeVisible();
  // No bands yet.
  await expect(page.getByText("Complete all four skills")).toBeVisible();
});

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}

/**
 * The results card for one criterion, located by its exact card title. Plain
 * getByText(criterion) is ambiguous: the same name also appears in that card's
 * justification ("Mock judgement for Task Response: …") and suggested fix.
 */
function criterionCard(page: Page, criterion: string) {
  return page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByText(criterion, { exact: true }) });
}

/**
 * Asserts one criterion card shows exactly the expected band. exact:true picks
 * the band figure rather than the "…the band 6.5 descriptor" prose beside it.
 */
async function expectCriterionBand(page: Page, criterion: string, band: string) {
  const card = criterionCard(page, criterion);
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card.getByText(band, { exact: true })).toBeVisible();
}

/** The headline band figure, scoped to its label so criterion bands can't match. */
function bandEstimate(page: Page) {
  return page.getByText("Band estimate").locator("..").getByText(/^\d\.\d$/);
}

test("reading drill: deterministic marking and band", async ({ page }) => {
  await login(page);
  await page.goto("/ielts");

  // Start the reading drill (its card row shows the passage title).
  await page
    .locator("div")
    .filter({ hasText: /^The Quiet Rise of Urban Beekeeping/ })
    .getByRole("button", { name: "Practice" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/ielts\/attempt\//, { timeout: 30_000 });

  // 7 correct answers, 1 deliberate mistake on r2 (correct: false).
  await page.getByRole("radio", { name: "true", exact: true }).first().check();
  const q2 = page.locator("fieldset").nth(1);
  await q2.getByRole("radio", { name: "true", exact: true }).check(); // wrong
  const q3 = page.locator("fieldset").nth(2);
  await q3.getByRole("radio", { name: "false", exact: true }).check();
  const q4 = page.locator("fieldset").nth(3);
  await q4.getByRole("radio", { name: "false", exact: true }).check();
  await page
    .getByRole("radio", {
      name: "Urban warmth lengthens the foraging season and plantings are diverse",
    })
    .check();
  await page
    .getByRole("radio", { name: "Flower-rich roadside planting" })
    .check();
  await page.locator('input[name="ans_r7"]').fill("Attention");
  await page.locator('input[name="ans_r8"]').fill("ten");

  await page.getByRole("button", { name: "Submit answers" }).click();

  // 7/8 → scaled 35/40 → reading band 8.0
  await expect(page.getByText("7/8 correct")).toBeVisible({ timeout: 30_000 });
  // 7/8 → scaled 35/40 on the Academic Reading table → band 8.0.
  await expect(bandEstimate(page)).toHaveText("8.0");
  // The mistake is reviewable with the accepted answer.
  await expect(page.getByText("Accepted: false")).toBeVisible();
});

test("writing task 2: examiner feedback with criterion bands", async ({ page }) => {
  await login(page);
  await page.goto("/ielts");

  await page
    .locator("div")
    .filter({ hasText: /^Remote work and cities/ })
    .getByRole("button", { name: "Practice" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/ielts\/attempt\//, { timeout: 30_000 });
  await expect(page.getByText("Writing Task 2")).toBeVisible();

  const essay = Array(26)
    .fill(
      "Working from home changes what city centres are for, but it does not make them pointless.",
    )
    .join(" ");
  await page.getByLabel("Your response").fill(essay);
  await page.getByRole("button", { name: "Submit for feedback" }).click();

  // Mock examiner: TR 6.5 / CC 6 / LR 6.5 / GRA 6 → average 6.25, which rounds
  // down to the half band → section band 6.0.
  await expectCriterionBand(page, "Task Response", "6.5");
  await expectCriterionBand(page, "Coherence and Cohesion", "6.0");
  await expectCriterionBand(page, "Lexical Resource", "6.5");
  await expectCriterionBand(page, "Grammatical Range and Accuracy", "6.0");
  await expect(bandEstimate(page)).toHaveText("6.0");
  await expect(page.getByText(/Mock overall comment/)).toBeVisible();
  await expect(
    page.getByText("Model-assisted feedback — an estimate, not an official score."),
  ).toBeVisible();
});

test("speaking part 1: upload fallback → transcript and bands", async ({ page }) => {
  await login(page);
  await page.goto("/ielts");

  await page
    .locator("div")
    .filter({ hasText: /^Daily routine/ })
    .getByRole("button", { name: "Practice" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/ielts\/attempt\//, { timeout: 30_000 });
  await expect(page.getByText("Speaking Part 1")).toBeVisible();

  // Upload a tiny fake webm — the mock ASR ignores the bytes.
  await page.getByLabel("Upload a recording").setInputFiles({
    name: "answer.webm",
    mimeType: "audio/webm",
    buffer: Buffer.from("fake-audio-bytes-for-mock-asr"),
  });

  // FC 6.5 / LR 6 / GRA 6 → average 6.17, rounds down → band 6.0. Pronunciation
  // is absent by design: it is not scored from a transcript.
  await expectCriterionBand(page, "Fluency and Coherence", "6.5");
  await expectCriterionBand(page, "Lexical Resource", "6.0");
  await expectCriterionBand(page, "Grammatical Range and Accuracy", "6.0");
  await expect(criterionCard(page, "Fluency and Coherence")).toContainText(
    "from transcript",
  );
  await expect(
    page.getByText(/Pronunciation is not assessed from a transcript/),
  ).toBeVisible();
  await expect(criterionCard(page, "Pronunciation")).toHaveCount(0);
  // Mock transcript surfaces on the results page.
  await expect(page.getByText(/early morning/).first()).toBeVisible();
  await expect(bandEstimate(page)).toHaveText("6.0");
});

test("hub shows recent attempts and latest bands", async ({ page }) => {
  await login(page);
  await page.goto("/ielts");

  // Reading 8.0 and the two 6.0s now populate the header.
  await expect(page.getByText("8.0").first()).toBeVisible();
  await expect(page.getByText("Band 8.0")).toBeVisible();
  // Listening still missing → no overall estimate yet.
  await expect(page.getByText("Complete all four skills")).toBeVisible();
});
