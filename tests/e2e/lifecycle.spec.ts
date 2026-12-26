import { test, expect } from "../fixtures/browser";

test("reconnecting replaces a loading frame and restarts its timeout", async ({
  page,
  widgetSite,
}) => {
  await page.route(`${widgetSite.formOrigin}/embed/**`, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Silent</title>" }),
  );
  await page.goto(widgetSite.hostOrigin);
  const open = page.locator("#open");
  await open.click();
  await expect(page.locator("iframe")).toHaveCount(1);
  await page.locator("feature-fountain").evaluate((widget) => {
    widget.remove();
    document.body.append(widget);
  });
  expect(await page.locator("iframe").count()).toBe(0);
  await open.click();
  await expect(page.locator("iframe")).toHaveCount(1);
  await expect(page.locator(".focus-guard")).toHaveCount(1);
  await page.clock.fastForward(15000);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.locator("#retry")).toBeVisible();
});

test("a session resolving after timeout offers a working retry", async ({
  page,
  widgetSite,
}) => {
  await page.goto(widgetSite.hostOrigin);
  await page.evaluate(() => {
    const original = Response.prototype.json;
    Response.prototype.json = async function () {
      Response.prototype.json = original;
      const body = await original.call(this);
      document.body.dataset.buffered = "true";
      await new Promise((resolve) => setTimeout(resolve, 16000));
      return body;
    };
  });
  await page.locator("#open").click();
  await expect(page.locator("body")).toHaveAttribute("data-buffered", "true");
  await page.clock.fastForward(17000);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("status")).toBeHidden();
  await page.locator("#retry").click();
  await expect(page.frameLocator("iframe").getByLabel("Title")).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
  await page.locator("#close").click();
  await expect(page.locator("#open")).toBeFocused();
});
