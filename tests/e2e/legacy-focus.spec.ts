import { test, expect } from "../fixtures/browser";

async function openWithKeyboard(
  page: import("@playwright/test").Page,
  origin: string,
) {
  await page.goto(origin);
  const button = page.getByRole("button", {
    name: "Request Feature",
    exact: true,
  });
  await expect(button).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("dialog", { name: "Request a feature", exact: true }),
  ).toBeVisible();
  await expect(
    page.frameLocator('iframe[title="Request a feature"]').getByLabel("Title", {
      exact: true,
    }),
  ).toBeVisible();
  return button;
}

for (const site of [
  { name: "same-site", origin: "legacyHostOrigin" as const },
  { name: "cross-site", origin: "legacyCrossSiteOrigin" as const },
]) {
  test(`legacy ${site.name} form keeps main focus order`, async ({
    page,
    legacyHostOrigin,
    legacyCrossSiteOrigin,
  }) => {
    const origin =
      site.origin === "legacyHostOrigin"
        ? legacyHostOrigin
        : legacyCrossSiteOrigin;
    const button = await openWithKeyboard(page, origin);
    const form = page.frameLocator('iframe[title="Request a feature"]');
    await expectMainFocusOrder(page, form, site.name === "cross-site");
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    await page.keyboard.press("Enter");
    await expectMainFocusOrder(page, form, site.name === "cross-site");
  });
}

async function expectMainFocusOrder(
  page: import("@playwright/test").Page,
  form: import("@playwright/test").FrameLocator,
  crossSite: boolean,
) {
  const title = form.getByLabel("Title", { exact: true });
  const close = page.getByRole("button", { name: "Close", exact: true });
  await expect(form.locator("#session")).toContainText('"type":"handshake"');
  await expect(form.locator("#session")).not.toContainText('"type":"focus"');
  if (crossSite) {
    await expect(close).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(title).toBeFocused();
    return;
  }
  const closeFocused = await close.evaluate((button) => {
    const root = button.getRootNode();
    return root instanceof ShadowRoot && button === root.activeElement;
  });
  if (closeFocused) await page.keyboard.press("Tab");
  await expect(title).toBeFocused();
}
