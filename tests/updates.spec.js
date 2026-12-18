import { test, expect } from "@playwright/test";
import { DAY, HOUR, MINUTE, SECOND, date, flush, open, start } from "./helpers.js";

test.beforeEach(({ page }) => open(page));

for (const [name, offset, interval, texts] of [
    ["second", -5 * SECOND, SECOND, ["5 seconds ago", "6 seconds ago", "7 seconds ago"]],
    ["minute", -5 * MINUTE, MINUTE, ["5 minutes ago", "6 minutes ago", "7 minutes ago"]],
    ["hour", -5 * HOUR, HOUR, ["5 hours ago", "6 hours ago", "7 hours ago"]],
    ["day", -3 * DAY, DAY, ["3 days ago", "4 days ago", "5 days ago"]]
]) {
    test(`should update the text every ${name}`, async ({ page }) => {
        await start(page, `<time datetime="${date(offset)}"></time>`);
        await expect(page.locator("time")).toHaveText(texts[0]);

        await page.clock.runFor(interval);
        await expect(page.locator("time")).toHaveText(texts[1]);

        await page.clock.runFor(interval);
        await expect(page.locator("time")).toHaveText(texts[2]);
    });
}

test("should switch to the next unit", async ({ page }) => {
    await start(page, `<time datetime="${date(-58 * SECOND)}"></time>`);
    await expect(page.locator("time")).toHaveText("58 seconds ago");

    await page.clock.runFor(2 * SECOND);
    await expect(page.locator("time")).toHaveText("1 minute ago");
});

test("should stop the updates after the cleanup", async ({ page }) => {
    await start(page, `<time datetime="${date(-5 * SECOND)}"></time>`);

    await page.evaluate(date => {
        window.cleanup();
        document.querySelector("main").insertAdjacentHTML("beforeend", `<time datetime="${date}">added</time>`);
    }, date(0));

    await page.clock.runFor(HOUR);
    await expect(page.locator("time")).toHaveText(["5 seconds ago", "added"]);
});

test("should not run timers while there is nothing to update", async ({ page }) => {
    await page.evaluate(() => {
        const set_timeout = window.setTimeout;
        window.timers = 0;
        window.setTimeout = (...args) => {
            window.timers++;
            return set_timeout(...args);
        };
    });

    await start(page, "");
    await page.evaluate(() => window.timers = 0);
    await page.clock.runFor(SECOND);
    expect(await page.evaluate(() => window.timers)).toBe(0);

    // An added element starts the updates.
    await page.evaluate(date => {
        document.querySelector("main").innerHTML = `<time datetime="${date}"></time>`;
    }, date(-5 * SECOND));

    await flush(page);
    await expect(page.locator("time")).toHaveText("6 seconds ago");

    // Once it is removed, the updates stop.
    await page.evaluate(() => document.querySelector("time").remove());
    await page.clock.runFor(2 * SECOND);
    await page.evaluate(() => window.timers = 0);
    await page.clock.runFor(MINUTE);
    expect(await page.evaluate(() => window.timers)).toBe(0);
});
