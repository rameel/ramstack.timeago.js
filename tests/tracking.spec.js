import { test, expect } from "@playwright/test";
import { HOUR, MINUTE, SECOND, date, flush, open, start } from "./helpers.js";

test.beforeEach(({ page }) => open(page));

test("should track an element added later", async ({ page }) => {
    await start(page, "");
    await page.evaluate(date => {
        document.querySelector("main").innerHTML = `<p><time datetime="${date}"></time></p>`;
    }, date(-3 * MINUTE));

    await flush(page);
    await expect(page.locator("time")).toHaveText("3 minutes ago");
});

test("should update the text when the date changes", async ({ page }) => {
    await start(page, `<time datetime="${date(-3 * MINUTE)}"></time>`);
    await page.evaluate(date => document.querySelector("time").dateTime = date, date(-5 * HOUR));

    await flush(page);
    await expect(page.locator("time")).toHaveText("5 hours ago");
});

test("should track an element that gets a date later", async ({ page }) => {
    await start(page, `<time>text</time>`);
    await page.evaluate(date => document.querySelector("time").dataset.datetime = date, date(-3 * MINUTE));

    await flush(page);
    await expect(page.locator("time")).toHaveText("3 minutes ago");
});

test("should stop updating an element that loses its date", async ({ page }) => {
    await start(page, `<time datetime="${date(-5 * SECOND)}"></time>`);
    await page.evaluate(() => document.querySelector("time").removeAttribute("datetime"));

    await page.clock.runFor(MINUTE);
    await expect(page.locator("time")).toHaveText("5 seconds ago");
});

// The first selector matches a removed element, the second one matches it only inside the list.
for (const selector of ["time", ".list time"]) {
    for (const removed of ["time", "li"]) {
        test(`should stop updating "${selector}" when its ${removed} is removed`, async ({ page }) => {
            await start(page, `<ul class="list"><li><time datetime="${date(-5 * SECOND)}"></time></li></ul>`, selector);

            const text = await page.evaluate(removed => {
                window.time = document.querySelector("time");
                document.querySelector(removed).remove();
                return window.time.textContent;
            }, removed);

            expect(text).toBe("5 seconds ago");

            await page.clock.runFor(MINUTE);
            expect(await page.evaluate(() => window.time.textContent)).toBe("5 seconds ago");
        });
    }
}

test("should resume updating an element that is added again", async ({ page }) => {
    await start(page, `<time datetime="${date(-5 * MINUTE)}"></time>`);
    await page.evaluate(() => {
        window.time = document.querySelector("time");
        window.time.remove();
    });

    await page.clock.runFor(2 * MINUTE);
    await page.evaluate(() => document.querySelector("main").append(window.time));

    await flush(page);
    await expect(page.locator("time")).toHaveText("7 minutes ago");

    await page.clock.runFor(MINUTE);
    await expect(page.locator("time")).toHaveText("8 minutes ago");
});

test("should keep updating an element that moves within the page", async ({ page }) => {
    await start(page, `<time datetime="${date(-5 * MINUTE)}"></time><p></p>`);
    await page.evaluate(() => document.querySelector("p").append(document.querySelector("time")));

    await page.clock.runFor(MINUTE);
    await expect(page.locator("p > time")).toHaveText("6 minutes ago");
});

test("should not touch an element that doesn't match the selector when it is added or its date changes", async ({ page }) => {
    await start(page, `<time datetime="${date(-3 * MINUTE)}">first</time>`, ".timeago");
    await page.evaluate(date => {
        document.querySelector("time").dateTime = date;
        document.querySelector("main").insertAdjacentHTML("beforeend", `<time datetime="${date}">second</time>`);
    }, date(-5 * HOUR));

    await page.clock.runFor(MINUTE);
    await expect(page.locator("time")).toHaveText(["first", "second"]);
});

// The class is set on the element itself, on its parent, and on the root element, which is outside the body.
for (const [selector, target] of [
    ["time.active", "time"],
    [".active time", "p"],
    [".active time", "html"]
]) {
    test(`should follow the class of ${target} with "${selector}"`, async ({ page }) => {
        const toggle = () => page.evaluate(target => document.querySelector(target).classList.toggle("active"), target);

        await start(page, `<p><time datetime="${date(-5 * MINUTE)}">text</time></p>`, selector);
        await expect(page.locator("time")).toHaveText("text");

        await toggle();
        await flush(page);
        await expect(page.locator("time")).toHaveText("5 minutes ago");

        await toggle();
        await page.clock.runFor(2 * MINUTE);
        await expect(page.locator("time")).toHaveText("5 minutes ago");

        await toggle();
        await flush(page);
        await expect(page.locator("time")).toHaveText("7 minutes ago");
    });
}

test("should stop updating an element that moves to where it doesn't match the selector", async ({ page }) => {
    await start(page, `<p class="list"><time datetime="${date(-5 * MINUTE)}"></time></p>`, ".list time");
    await page.evaluate(() => document.querySelector("main").append(document.querySelector("time")));

    await page.clock.runFor(MINUTE);
    await expect(page.locator("time")).toHaveText("5 minutes ago");
});

test("should track elements when the body is added later", async ({ page }) => {
    await page.evaluate(date => {
        const body = document.body;
        body.innerHTML = `<time datetime="${date}"></time>`;
        body.remove();
        window.timeago("time");
        document.documentElement.append(body);
    }, date(-3 * MINUTE));

    await flush(page);
    await expect(page.locator("time")).toHaveText("3 minutes ago");
});
