import { test, expect } from "../fixtures/browser";

function pause() {
  let resume!: () => void;
  const promise = new Promise<void>((resolve) => {
    resume = resolve;
  });
  return { promise, resume };
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
  { width: 640, height: 300 },
]) {
  test(`Close stays in place while loading at ${viewport.width}px`, async ({
    page,
    widgetSite,
  }) => {
    await page.setViewportSize(viewport);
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
    await page.goto(widgetSite.hostOrigin);
    const trigger = page.getByRole("button", { name: "Request Feature" });
    await trigger.click();
    const close = page.getByRole("button", { name: "Close" });
    const top = () => close.evaluate((el) => el.getBoundingClientRect().top);
    const status = page.getByRole("status");
    await expect(status).toHaveText("Loading feature request form…");
    const initial = await top();
    session.resume();
    await expect(page.locator("iframe")).toHaveCount(1);
    await expect(status).toHaveText("Loading feature request form…");
    expect(Math.abs((await top()) - initial)).toBeLessThanOrEqual(1);

    form.resume();
    await expect(page.frameLocator("iframe").getByLabel("Title")).toBeFocused();
    await expect(status).toHaveCount(0);
    expect(Math.abs((await top()) - initial)).toBeLessThanOrEqual(1);
    if (viewport.height === 300) {
      const dialog = page.getByRole("dialog");
      expect(
        await dialog.evaluate((el) => el.scrollHeight > el.clientHeight),
      ).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });
}
