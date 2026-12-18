import process from "node:process";

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const NOW = Date.parse("2026-01-13T12:00:00Z");

/**
 * Opens the test page with the clock stopped at a fixed moment.
 * The time then passes only through `page.clock`.
 */
export async function open(page) {
    await page.clock.install({ time: NOW - HOUR });
    await page.goto(`file://${process.cwd()}/tests/assets/generic.html`);
    await page.clock.pauseAt(NOW);
}

/**
 * Returns the ISO date that is the specified number of milliseconds away from the start of the test.
 */
export function date(offset) {
    return new Date(NOW + offset).toISOString();
}

/**
 * Sets the content of the page, calls `timeago`, and lets it format the elements.
 * The cleanup function is available to the page as `window.cleanup`.
 */
export async function start(page, html, selector = "time", options = undefined) {
    await page.evaluate(([html, selector, options]) => {
        document.querySelector("main").innerHTML = html;
        window.cleanup = window.timeago(selector, options);
    }, [html, selector, options]);

    await flush(page);
}

/**
 * Runs the timers that are already due.
 */
export async function flush(page) {
    await page.clock.runFor(1);
}
