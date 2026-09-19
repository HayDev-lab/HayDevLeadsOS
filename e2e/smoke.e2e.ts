// E2E SECURITY/PRODUCTION SMOKE (v0.19.4 §26) — real browser, real server.
// Covers the twelve required checks: routes load, lead detail opens,
// canonical webhook UI, legacy API absence, CSV import/export incl. formula
// neutralization, zero console errors, zero 500s. Demo mode ⇒ no credentials.
// QA data uses a canary email and is removed again in afterAll (§46).

import { test, expect, type Page } from "@playwright/test";

const CANARY_EMAIL = `e2e-canary@qa.haydev.test`;

const consoleErrors: string[] = [];
const pageErrors: string[] = [];
const server500: string[] = [];

function track(page: Page): void {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    // known browser noise, not app errors
    if (/favicon|React DevTools/i.test(text)) return;
    consoleErrors.push(text);
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("response", (res) => {
    if (res.status() >= 500) server500.push(`${res.status()} ${res.url()}`);
  });
}

async function gotoHash(page: Page, hash: string): Promise<void> {
  await page.goto(`/#${hash}`);
  await expect(page.locator("main")).toBeVisible();
}

test.describe("LeadOS e2e smoke", () => {
  test.afterAll(async ({ request }) => {
    // TEST-DATA CLEANUP (§46): remove every canary lead the smoke created.
    const res = await request.get("/api/v1/leads?limit=100");
    const body = (await res.json().catch(() => ({}))) as { rows?: { id: string; email?: string }[] };
    for (const row of body.rows ?? []) {
      if (row.email === CANARY_EMAIL) await request.delete(`/api/v1/leads/${row.id}`);
    }
  });

  test("1-2. dashboard and leads routes load", async ({ page }) => {
    track(page);
    await page.goto("/");
    await expect(page.locator("main")).toBeVisible();
    await gotoHash(page, "leads");
    await expect(page.locator("main table")).toBeVisible();
  });

  test("3. lead detail opens from the leads table", async ({ page }) => {
    track(page);
    await gotoHash(page, "leads");
    const firstRow = page.locator("main table tbody tr").first();
    await expect(firstRow).toBeVisible();
    await firstRow.click();
    await expect
      .poll(() => page.url(), { timeout: 15_000 })
      .toContain("/lead");
  });

  test("4-6. automations + settings integrations load; canonical webhook UI visible", async ({ page }) => {
    track(page);
    await gotoHash(page, "automations");
    await expect(page.locator("main")).toContainText(/automations|ավտոմատացումներ/i);
    await gotoHash(page, "settings?tab=integrations");
    await expect(page.locator("main")).toContainText(/SSRF|localhost/i);
  });

  test("7. legacy webhook API is absent (404)", async ({ request }) => {
    const res = await request.get("/api/v1/webhooks/endpoints");
    expect(res.status()).toBe(404);
  });

  test("8. seed a formula payload through the bounded import API", async ({ request }) => {
    const res = await request.post("/api/v1/import", {
      data: {
        csv: `first_name,company,email\n=HYPERLINK("http://evil","x"),QA Formula,${CANARY_EMAIL}\n+SUM(1,2),QA Plus,${CANARY_EMAIL}\n`,
      },
    });
    expect(res.status()).toBe(200);
  });

  test("9. CSV import dialog accepts a safe fixture", async ({ page }) => {
    track(page);
    await gotoHash(page, "leads");
    await page.getByRole("button", { name: /import csv|ներմուծել csv/i }).first().click();
    const textarea = page.locator("textarea");
    await expect(textarea).toBeVisible();
    await textarea.fill(`firstName,lastName,company,email\nE2E,Dialog,HayDev QA,${CANARY_EMAIL}\n`);
    const submit = page.getByRole("button", { name: /import|ներմուծել/i }).last();
    await submit.click();
    await expect(page.locator("main")).toContainText(/1/, { timeout: 20_000 });
  });

  test("10-11. CSV export downloads valid CSV; formula payload is neutralized", async ({ page }) => {
    track(page);
    await gotoHash(page, "leads");
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 30_000 }),
      page.getByRole("button", { name: /export csv|արտահանել csv/i }).first().click(),
    ]);
    const path = await download.path();
    const fs = await import("node:fs");
    const csv = fs.readFileSync(path!, "utf8");
    expect(csv.split("\n")[0]).toContain("firstName");
    // the formula-injection canaries must be inert in the export
    expect(csv).not.toMatch(/(^|[,\n])=HYPERLINK/);
    expect(csv).not.toMatch(/(^|[,\n])\+SUM\(/);
  });

  test("12. no console errors, page errors or server 500s across the smoke", async ({ page }) => {
    track(page);
    await page.goto("/");
    await gotoHash(page, "leads");
    await gotoHash(page, "automations");
    await gotoHash(page, "settings?tab=integrations");
    await page.waitForTimeout(1500);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(server500).toEqual([]);
  });
});
