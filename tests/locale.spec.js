import { test, expect } from "@playwright/test";
import { MINUTE, date, open, start } from "./helpers.js";

test.use({ locale: "de-DE" });
test.beforeEach(({ page }) => open(page));

for (const [name, options] of [
    ["there are no options", undefined],
    ["the options have no locale", {}],
    ["the locale is an empty string", { locale: "" }],
    ["the locale is null", { locale: null }]
]) {
    test(`should use the locale of the browser when ${name}`, async ({ page }) => {
        await start(page, `<time datetime="${date(-3 * MINUTE)}"></time>`, "time", options);
        await expect(page.locator("time")).toHaveText("vor 3 Minuten");
    });
}

test("should use the specified locale", async ({ page }) => {
    await start(page, `<time datetime="${date(-3 * MINUTE)}"></time>`, "time", { locale: "es" });
    await expect(page.locator("time")).toHaveText("hace 3 minutos");
});
