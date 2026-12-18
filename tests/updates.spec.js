import { test, expect } from "@playwright/test";
import { DAY, HOUR, MINUTE, SECOND, date, flush, open, start } from "./helpers.js";

test.beforeEach(({ page }) => open(page));

for (const [name, offset, interval, texts] of [
    ["second", -5 * SECOND, SECOND, ["5 seconds ago", "6 seconds ago", "7 seconds ago"]],
    ["minute", -5 * MINUTE, MINUTE, ["5 minutes ago", "6 minutes ago", "7 minutes ago"]],
    ["hour", -5 * HOUR, HOUR, ["5 hours ago", "6 hours ago", "7 hours ago"]],
    ["day", -3 * DAY, DAY, ["3 days ago", "4 days ago", "5 days ago"]],
    ["second", 5 * SECOND, SECOND, ["in 5 seconds", "in 4 seconds", "in 3 seconds"]],
    ["minute", 5 * MINUTE, MINUTE, ["in 5 minutes", "in 4 minutes", "in 3 minutes"]],
    ["hour", 5 * HOUR, HOUR, ["in 5 hours", "in 4 hours", "in 3 hours"]],
    ["day", 5 * DAY, DAY, ["in 5 days", "in 4 days", "in 3 days"]]
]) {
    test(`should update the text every ${name} for a date in the ${offset < 0 ? "past" : "future"}`, async ({ page }) => {
        await start(page, `<time datetime="${date(offset)}"></time>`);
        await expect(page.locator("time")).toHaveText(texts[0]);

        await page.clock.runFor(interval);
        await expect(page.locator("time")).toHaveText(texts[1]);

        await page.clock.runFor(interval);
        await expect(page.locator("time")).toHaveText(texts[2]);
    });
}

// Each step is the time that passes and the text after it.
for (const [name, offset, steps] of [
    ["seconds to minutes", -58 * SECOND, [
        [0, "58 seconds ago"],
        [2 * SECOND, "1 minute ago"]
    ]],
    ["minutes to seconds", 61 * SECOND, [
        [0, "in 2 minutes"],
        [SECOND, "in 1 minute"],
        [SECOND, "in 59 seconds"]
    ]],
    ["hours to minutes", HOUR + 10 * MINUTE, [
        [0, "in 2 hours"],
        [10 * MINUTE, "in 1 hour"],
        [MINUTE, "in 59 minutes"]
    ]],
    ["days to hours", DAY + 5 * HOUR, [
        [0, "in 2 days"],
        [5 * HOUR, "tomorrow"],
        [HOUR, "in 23 hours"]
    ]],
    ["weeks to days", 11 * DAY, [
        [0, "in 2 weeks"],
        [DAY, "next week"],
        [4 * DAY, "in 6 days"]
    ]],
    ["the future to the past", 1500, [
        [0, "in 2 seconds"],
        [SECOND, "in 1 second"],
        [SECOND, "now"],
        [SECOND, "1 second ago"]
    ]]
]) {
    test(`should switch from ${name}`, async ({ page }) => {
        await start(page, `<time datetime="${date(offset)}"></time>`);

        for (const [time, text] of steps) {
            await page.clock.runFor(time);
            await expect(page.locator("time")).toHaveText(text);
        }
    });
}

test("should correct the text within a minute after the computer sleeps", async ({ page }) => {
    await start(page, `<time datetime="${date(DAY + 5 * HOUR)}"></time>`);
    await expect(page.locator("time")).toHaveText("in 2 days");

    // During the sleep, the time passes, but the timers don't run.
    await page.clock.setSystemTime(date(6 * HOUR));
    await expect(page.locator("time")).toHaveText("in 2 days");

    await page.clock.runFor(MINUTE);
    await expect(page.locator("time")).toHaveText("in 23 hours");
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
