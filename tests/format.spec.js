import { test, expect } from "@playwright/test";
import { DAY, HOUR, MINUTE, SECOND, date, open, start } from "./helpers.js";

test.beforeEach(({ page }) => open(page));

for (const [offset, expected] of [
    [-5 * SECOND, "5 seconds ago"],
    [-3 * MINUTE, "3 minutes ago"],
    [-5 * HOUR, "5 hours ago"],
    [-DAY, "yesterday"],
    [-3 * DAY, "3 days ago"],
    [-14 * DAY, "2 weeks ago"],
    [-70 * DAY, "2 months ago"],
    [-800 * DAY, "2 years ago"],
    [30 * SECOND, "in 30 seconds"],
    [2 * HOUR, "in 2 hours"],
    [3 * DAY, "in 3 days"]
]) {
    test(`should show "${expected}"`, async ({ page }) => {
        await start(page, `<time datetime="${date(offset)}"></time>`);
        await expect(page.locator("time")).toHaveText(expected);
    });
}

test("should read the date from data-datetime", async ({ page }) => {
    await start(page, `<span data-datetime="${date(-3 * MINUTE)}"></span>`, "span");
    await expect(page.locator("span")).toHaveText("3 minutes ago");
});

test("should prefer datetime to data-datetime", async ({ page }) => {
    await start(page, `<time datetime="${date(-3 * MINUTE)}" data-datetime="${date(-5 * HOUR)}"></time>`);
    await expect(page.locator("time")).toHaveText("3 minutes ago");
});

test("should read digits as a timestamp in milliseconds", async ({ page }) => {
    await start(page, `<time datetime="${Date.parse(date(-3 * MINUTE))}"></time>`);
    await expect(page.locator("time")).toHaveText("3 minutes ago");
});

test("should keep the text of an element with an invalid or missing date", async ({ page }) => {
    await start(page, `<time datetime="invalid">first</time><time>second</time>`);
    await expect(page.locator("time")).toHaveText(["first", "second"]);
});

test("should keep the text of an element that doesn't match the selector", async ({ page }) => {
    await start(page, `<time class="timeago" datetime="${date(-3 * MINUTE)}"></time><time datetime="${date(0)}">text</time>`, ".timeago");
    await expect(page.locator("time")).toHaveText(["3 minutes ago", "text"]);
});
