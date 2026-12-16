import { readFile } from "node:fs/promises";
import { expect, test, attachScreenshot } from "../playwright-fixture";
import { apiUrl, e2eCredentials } from "./e2e-runtime.mjs";

test.describe.configure({ mode: "serial" });

test("landing, public navigation, demo shop, and responsive mobile navigation", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page).toHaveTitle("ReviewRisk - Fake Review Detection");
  await expect(page.getByRole("heading", { name: /Detect.*Fake Reviews.*Instantly/ })).toBeVisible();
  await attachScreenshot(page, testInfo, "landing-desktop.png");

  await page.getByRole("link", { name: "Try AI Detector" }).click();
  await expect(page).toHaveURL(/\/detect$/);
  await page.goto("/demo-shop");
  await expect(page.locator("h1").first()).toBeVisible();
  const productCards = page.locator("article");
  await expect(productCards).toHaveCount(6);
  for (let index = 0; index < await productCards.count(); index += 1) {
    const productCard = productCards.nth(index);
    await productCard.scrollIntoViewIfNeeded();
    await expect.poll(async () => {
      const loadedImage = await productCard.locator("img").evaluateAll((images) =>
        images.some((image) => image.complete && image.naturalWidth > 0),
      );
      if (loadedImage) return true;
      return productCard.getByText("Product image unavailable").isVisible().catch(() => false);
    }).toBe(true);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await attachScreenshot(page, testInfo, "demo-shop.png");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("nav button").click();
  await expect(page.locator("nav").getByRole("link", { name: "Detect" })).toBeVisible();
  const mobileLayout = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(mobileLayout.document, "mobile landing page should not overflow horizontally").toBeLessThanOrEqual(mobileLayout.viewport);
  await attachScreenshot(page, testInfo, "landing-mobile.png");
});

test("individual review validation, three authenticity states, and three sentiment labels", async ({ page }, testInfo) => {
  await page.goto("/detect");
  const reviewInput = page.getByPlaceholder("Paste a product review here...");
  await page.getByRole("button", { name: "Analyze Review" }).click();
  await expect(page.getByRole("alert").getByText("Please enter a review to analyze.")).toBeVisible();

  const authenticityCases = [
    {
      label: "Likely Genuine",
      review: "The item arrived exactly as described. The package was intact, it fits correctly, and I have used it several times with no problems.",
    },
    {
      label: "Suspicious",
      review: "I bought this after reading the specifications. It arrived on Tuesday. The color is slightly darker than the picture, but the size is correct.",
    },
    {
      label: "Likely Fake",
      review: "I received the package yesterday. The box was undamaged. I have not tried the product yet.",
    },
  ];

  for (const [index, sample] of authenticityCases.entries()) {
    await reviewInput.fill(sample.review);
    await page.getByRole("button", { name: "Analyze Review" }).click();
    await expect(page.getByText(sample.label, { exact: true })).toBeVisible();
    await expect(page.getByText(/Risk score \(CG probability\)/)).toBeVisible();
    await expect(page.getByText(/Model confidence:/)).toBeVisible();
    await expect(page.getByLabel("Corpus class probabilities").getByText(/CG means Computer Generated and OR means Original Review/)).toBeVisible();
    await expect(page.getByText("Linear SVM term contributions", { exact: true })).toBeVisible();
    await expect(page.getByText(/Averaged raw LinearSVC contributions across calibration folds/)).toBeVisible();
    await attachScreenshot(page, testInfo, `authenticity-${index + 1}-${sample.label.toLowerCase().replaceAll(" ", "-")}.png`);
  }

  const sentimentCases = [
    { label: "Positive", review: "Excellent, wonderful product! I love it." },
    { label: "Negative", review: "Terrible, awful product. I hate it." },
    { label: "Neutral", review: "The package arrived on Tuesday." },
  ];
  for (const sample of sentimentCases) {
    await reviewInput.fill(sample.review);
    await page.getByRole("button", { name: "Analyze Review" }).click();
    await expect(page.locator("p").filter({ hasText: `Sentiment: ${sample.label}` }).first()).toBeVisible();
  }
});

test("CSV batch upload, row-level export download, and validation errors", async ({ page }, testInfo) => {
  await page.goto("/csv-analyzer");
  const input = page.locator('input[type="file"]');
  const csvLines = [
    "text,category",
    '"Synthetic review marker battery item 000 arrived on Tuesday. The box has three parts and is blue.",Electronics',
    ...Array.from({ length: 51 }, (_, i) =>
      `"Product item ${String(i + 1).padStart(3, "0")} is blue, has three parts, and arrived on Tuesday.",Electronics`,
    ),
  ];
  const batchCsv = Buffer.from(csvLines.join("\n"), "utf8");

  await input.setInputFiles({ name: "reviewrisk-e2e-batch.csv", mimeType: "text/csv", buffer: batchCsv });
  await expect(page.getByText(/Analyzing reviewrisk-e2e-batch\.csv/)).toBeVisible();
  await expect(page.getByText(/Batch [a-f0-9]{32}/i)).toBeVisible({ timeout: 90_000 });
  const totalCard = page.locator(".glass-card").filter({ hasText: "Total Reviews" }).first();
  await expect(totalCard.getByText("52", { exact: true })).toBeVisible();
  const sentimentSummary = page.locator(".glass-card").filter({
    has: page.getByRole("heading", { name: "Independent sentiment" }),
  });
  await expect(sentimentSummary.locator("div.rounded-lg").filter({ hasText: "Neutral" }).getByText("52", { exact: true })).toBeVisible();
  await attachScreenshot(page, testInfo, "csv-batch-results.png");

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 15_000 }),
    page.getByRole("button", { name: /Download detailed CSV report/ }).click(),
  ]);
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const exportedCsv = await readFile(downloadPath!, "utf8");
  expect(exportedCsv).toContain('"Review","Dataset Label","Authenticity"');
  expect(exportedCsv).toContain("Synthetic review marker battery item 000 arrived on Tuesday.");
  expect(exportedCsv.split("\r\n")).toHaveLength(53);
  await testInfo.attach("batch-export.csv", { path: downloadPath!, contentType: "text/csv" });

  await input.setInputFiles({
    name: "missing-text-column.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("review\nA synthetic row without the required text header.\n", "utf8"),
  });
  await expect(page.getByRole("alert").getByText("CSV must contain a 'text' or 'text_' column.")).toBeVisible();
  await attachScreenshot(page, testInfo, "csv-missing-column-error.png");

  await input.setInputFiles({
    name: "blank-review.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("text,category\n,Electronics\n", "utf8"),
  });
  await expect(page.getByRole("alert").getByText(/Blank review text in CSV row/)).toBeVisible();
});

test("admin authentication, dashboard charts, history filters, pagination, and export", async ({ page }, testInfo) => {
  const unauthenticated = await page.request.get(`${apiUrl}/review-logs`);
  expect(unauthenticated.status()).toBe(401);

  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.getByPlaceholder("Username").fill(e2eCredentials.username);
  await page.getByPlaceholder("Password").fill(`${e2eCredentials.password}-invalid`);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByRole("alert").getByText("Admin sign-in failed. Check the credentials and backend configuration.")).toBeVisible();

  await page.getByPlaceholder("Password").fill(e2eCredentials.password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByText("Admin sign-in failed. Check the credentials and backend configuration.")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  const totalCard = page.locator(".glass-card").filter({ hasText: "Analyzed Reviews" }).first();
  await expect(totalCard.getByText("58", { exact: true })).toBeVisible();
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await attachScreenshot(page, testInfo, "admin-dashboard-charts.png");

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileMenuButton = page.getByRole("button", { name: "Open admin navigation" });
  await expect(mobileMenuButton).toHaveAttribute("aria-expanded", "false");
  const adminSidebar = page.getByRole("complementary", { name: "Admin navigation" });
  await expect.poll(async () => {
    const bounds = await adminSidebar.boundingBox();
    return bounds ? bounds.x + bounds.width : Number.POSITIVE_INFINITY;
  }).toBeLessThanOrEqual(0);

  const drawerOverlay = page.locator('button[aria-label="Close admin navigation"].fixed');
  await expect(drawerOverlay).toHaveCount(0);
  await mobileMenuButton.click();
  await expect(mobileMenuButton).toHaveAttribute("aria-expanded", "true");
  await expect(drawerOverlay).toHaveCount(1);
  await expect.poll(async () => (await adminSidebar.boundingBox())?.x ?? Number.NEGATIVE_INFINITY).toBeGreaterThanOrEqual(0);
  await expect(adminSidebar.getByRole("link", { name: "Review Logs" })).toBeVisible();
  await attachScreenshot(page, testInfo, "admin-dashboard-mobile-drawer-open.png");
  await adminSidebar.getByRole("link", { name: "Review Logs" }).click();
  await expect(page).toHaveURL(/\/admin\/logs$/);
  await expect(mobileMenuButton).toHaveAttribute("aria-expanded", "false");
  await expect(drawerOverlay).toHaveCount(0);
  await expect.poll(async () => {
    const bounds = await adminSidebar.boundingBox();
    return bounds ? bounds.x + bounds.width : Number.POSITIVE_INFINITY;
  }).toBeLessThanOrEqual(0);
  await page.goto("/admin/dashboard");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  const adminMobileLayout = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    main: document.querySelector("main")?.getBoundingClientRect().width ?? 0,
    mainContent: document.querySelector("main")?.scrollWidth ?? 0,
  }));
  expect(adminMobileLayout.document, "mobile admin dashboard should not overflow horizontally").toBeLessThanOrEqual(adminMobileLayout.viewport);
  expect(adminMobileLayout.main, "admin content should use the mobile viewport").toBeGreaterThanOrEqual(350);
  expect(adminMobileLayout.mainContent, "admin content should not be clipped horizontally").toBeLessThanOrEqual(adminMobileLayout.main);
  const mobileChart = await page.locator(".recharts-surface").first().boundingBox();
  expect(mobileChart, "dashboard chart should remain laid out on mobile").not.toBeNull();
  expect(mobileChart!.x, "dashboard chart should remain inside the mobile viewport").toBeGreaterThanOrEqual(0);
  expect(mobileChart!.x + mobileChart!.width, "dashboard chart should not exceed the mobile viewport").toBeLessThanOrEqual(390);
  await attachScreenshot(page, testInfo, "admin-dashboard-mobile.png");
  await page.setViewportSize({ width: 1366, height: 900 });

  await page.getByRole("link", { name: "Review Logs" }).click();
  await expect(page).toHaveURL(/\/admin\/logs$/);
  await expect(page.getByRole("heading", { name: "Review Logs" })).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(50);
  await expect(page.getByText("Showing 50 of 50 loaded reviews")).toBeVisible();
  await page.getByRole("button", { name: "Load older analyses" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(58);
  await expect(page.getByText("Showing 58 of 58 loaded reviews")).toBeVisible();

  const [logsDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "CSV", exact: true }).click(),
  ]);
  const logsPath = await logsDownload.path();
  expect(logsPath).not.toBeNull();
  const logsCsv = await readFile(logsPath!, "utf8");
  expect(logsCsv).toContain('"ID","Review Text","Prediction"');
  expect(logsCsv).toContain("Synthetic review marker battery item 000 arrived on Tuesday.");
  await testInfo.attach("history-export.csv", { path: logsPath!, contentType: "text/csv" });
  await attachScreenshot(page, testInfo, "history-paginated.png");

  await page.getByPlaceholder("Search reviews...").fill("battery");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr").first()).toContainText("battery");
  await expect(page.getByText("Showing 1 of 1 loaded reviews")).toBeVisible();

  await page.getByPlaceholder("Search reviews...").clear();
  const selects = page.getByRole("combobox");
  await selects.nth(1).click();
  await page.getByRole("option", { name: "Electronics" }).click();
  await expect(page.locator("tbody tr").first()).toContainText("Electronics");
  await expect(page.getByRole("button", { name: "Load older analyses" })).toBeVisible();

  await selects.nth(2).click();
  await page.getByRole("option", { name: "Neutral" }).click();
  await expect(page.locator("tbody tr").first()).toContainText("Neutral");

  const today = new Date().toISOString().slice(0, 10);
  const dateFilterResponse = page.waitForResponse((response) =>
    response.url().includes("start_date=") && response.url().includes(encodeURIComponent(today)),
  );
  await page.getByLabel("Start date").fill(today);
  expect((await dateFilterResponse).status()).toBe(200);
  await attachScreenshot(page, testInfo, "history-filtered.png");

  const token = await page.evaluate(() => sessionStorage.getItem("adminToken"));
  expect(token).toBeTruthy();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  const revokedAccess = await page.request.get(`${apiUrl}/review-logs`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(revokedAccess.status()).toBe(401);
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await attachScreenshot(page, testInfo, "admin-logout-protected-route.png");
});
