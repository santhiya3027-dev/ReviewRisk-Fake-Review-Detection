import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import type { Page, TestInfo } from "@playwright/test";
import { apiUrl, frontendUrl } from "./e2e/e2e-runtime.mjs";

export type BrowserDiagnostics = {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: { url: string; error: string | null }[];
};

async function captureScreenshot(page: Page, testInfo: TestInfo, name: string) {
  const image = await page.screenshot({ fullPage: false, timeout: 10_000 });
  await mkdir(testInfo.outputDir, { recursive: true });
  await writeFile(testInfo.outputPath(name), image);
  await testInfo.attach(name, { body: image, contentType: "image/png" });
}

const diagnosticsByPage = new WeakMap<Page, BrowserDiagnostics>();

test.beforeEach(async ({ page }) => {
  const diagnostics: BrowserDiagnostics = {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };
  diagnosticsByPage.set(page, diagnostics);
  page.on("console", (message) => {
    if (message.type() === "error") diagnostics.consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => diagnostics.pageErrors.push(error.stack ?? error.message));
  page.on("requestfailed", (request) => {
    diagnostics.failedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText ?? null,
    });
  });
});

test.afterEach(async ({ page }, testInfo) => {
  const diagnostics = diagnosticsByPage.get(page);
  if (!diagnostics) return;

  const diagnosticJson = JSON.stringify(diagnostics, null, 2);
  await mkdir(testInfo.outputDir, { recursive: true });
  await writeFile(testInfo.outputPath("browser-diagnostics.json"), diagnosticJson);
  await testInfo.attach("browser-diagnostics.json", {
    body: Buffer.from(diagnosticJson),
    contentType: "application/json",
  });

  expect(diagnostics.pageErrors, "uncaught browser page errors").toEqual([]);
  const localFailures = diagnostics.failedRequests.filter(({ url, error }) => {
    let isLocalRequest = false;
    try {
      const hostname = new URL(url).hostname;
      isLocalRequest = hostname === "127.0.0.1" || hostname === "localhost";
    } catch {
      // Ignore malformed URLs here; the browser will report meaningful failures separately.
    }
    const isExpectedService = url.startsWith(apiUrl) || url.startsWith(frontendUrl);
    return (isLocalRequest || isExpectedService) && error !== "net::ERR_ABORTED";
  });
  expect(localFailures, "failed requests to the ReviewRisk app or API").toEqual([]);
});

export { expect, test };

export async function attachScreenshot(page: Page, testInfo: TestInfo, name: string) {
  await captureScreenshot(page, testInfo, name);
}
