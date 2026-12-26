import { test, expect } from "../fixtures/browser";

function pause() {
  let resume!: () => void;
  const promise = new Promise<void>((resolve) => {
    resume = resolve;
  });
  return { promise, resume };
}

for (const { width, height, retry } of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
  { width: 640, height: 300 },
  { width: 1280, height: 720, retry: true },
]) {
  test(`Close stays in place while loading at ${width}px${retry ? " after retry" : ""}`, async ({
    page,
    widgetSite,
  }) => {
    await page.setViewportSize({ width, height });
    const session = pause();
    const form = pause();
    await page.route("**/embed-sessions", async (route) => {
      await session.promise;
      await route.continue();
    });
    await page.route(`${widgetSite.formOrigin}/embed/**`, async (route) => {
      await form.promise;
      await route.continue();
    });
    if (retry) {
      await page.route("**/embed-sessions", (route) => route.abort(), {
        times: 1,
      });
    }
    await page.goto(widgetSite.hostOrigin);
    const trigger = page.getByRole("button", { name: "Request Feature" });
    await trigger.click();
    if (retry) await page.getByRole("button", { name: "Try again" }).click();
    const close = page.getByRole("button", { name: "Close" });
    const top = () => close.evaluate((el) => el.getBoundingClientRect().top);
    const status = page.getByRole("status");
    await expect(status).toHaveText("Loading feature request form…");
    await expect(status).toHaveCSS("height", "320px");
    const initial = await top();
    session.resume();
    const frame = page.locator("iframe");
    await expect(frame).toHaveJSProperty("inert", true);
    await expect(frame).toHaveCSS("height", "320px");
    await expect(status).toHaveText("Loading feature request form…");
    expect(Math.abs((await top()) - initial)).toBeLessThanOrEqual(1);

    form.resume();
    await expect(page.frameLocator("iframe").getByLabel("Title")).toBeFocused();
    await expect(frame).toHaveJSProperty("inert", false);
    await expect(status).toHaveCount(0);
    expect(Math.abs((await top()) - initial)).toBeLessThanOrEqual(1);
    if (height === 300) {
      const dialog = page.getByRole("dialog");
      expect(
        await dialog.evaluate((el) => el.scrollHeight > el.clientHeight),
      ).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });
}

test("Tab stays on Close and Escape works before a cross-site form is ready", async ({
  page,
  crossSiteOrigin,
}) => {
  await page.route("**/embed/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<input id="title"><script>addEventListener("focus", () => document.querySelector("#title").focus())</script>',
    }),
  );
  await page.goto(crossSiteOrigin);
  const trigger = page.getByRole("button", { name: "Request Feature" });
  const close = page.getByRole("button", { name: "Close" });
  await trigger.click();
  await expect(page.frameLocator("iframe").locator("#title")).toBeAttached();
  await expect(page.locator("iframe")).toHaveJSProperty("inert", true);
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.clock.runFor(32);
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(trigger).toBeFocused();
});
