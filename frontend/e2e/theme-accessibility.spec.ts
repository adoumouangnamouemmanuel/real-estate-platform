import { test, expect } from "./fixtures";
test("forms remain keyboard usable with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).focus();
  await page.keyboard.type("client@example.test");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
});
test("public navigation fits a narrow viewport without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/properties");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
});
test("discovery remains usable under a constrained mobile network", async ({
  page,
  context,
  browserName,
}, testInfo) => {
  test.skip(
    browserName !== "chromium",
    "CDP network/CPU emulation requires Chromium.",
  );
  const session = await context.newCDPSession(page);
  await session.send("Network.enable");
  await session.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 768 * 1024,
    uploadThroughput: 256 * 1024,
  });
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.setViewportSize({ width: 360, height: 740 });
  const start = Date.now();
  await page.goto("/properties", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("article").first()).toBeVisible({
    timeout: 20000,
  });
  const elapsedMs = Date.now() - start;
  const resources = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((entry) => ({
      name: new URL(entry.name).pathname,
      bytes: (entry as PerformanceResourceTiming).transferSize,
    })),
  );
  await testInfo.attach("constrained-discovery-baseline", {
    body: JSON.stringify(
      {
        elapsedMs,
        latencyMs: 150,
        downloadKiBps: 768,
        cpuSlowdown: 4,
        viewport: 360,
        resources,
      },
      null,
      2,
    ),
    contentType: "application/json",
  });
  expect(elapsedMs).toBeLessThan(20000);
});
