/**
 * Provides options for configuring the `timeago` behavior.
 */
interface TimeagoOptions {
    /**
     * Language/locale code for relative time formatting.
     *
     * @example
     * ```ts
     * timeago('.timeago', { locale: 'es' });
     * ```
     *
     * @default undefined (falls back to browser's default locale)
     */
    locale?: string;
}

/**
 * @internal
 * Internal metadata stored for each tracked time element.
 */
interface TimeagoMetadata {
    /**
     * The reference date/time that this element represents.
     */
    date: Date;

    /**
     * The unit that was last used for formatting.
     */
    unit: Intl.RelativeTimeFormatUnit;

    /**
     * Timestamp (in seconds since epoch) when the next update should happen.
     * After this moment the element should be re-formatted.
     */
    next: number;
}

/**
 * Creates live-updating relative time labels (like "3 minutes ago", "in 2 hours", etc.)
 *
 * Automatically tracks elements with `datetime` attribute or `data-datetime` attribute,
 * updates them periodically using efficient smart intervals,
 * and reacts to DOM changes via `MutationObserver`.
 *
 * @remarks
 * - This function mutates the `textContent` of matched elements.
 * - Elements must contain a valid date value in `datetime` or `data-datetime` attribute.
 *
 * @example
 * ```ts
 * // Basic usage - will look for elements with datetime attribute
 * const cleanup = timeago('[datetime]');
 *
 * // With custom locale
 * const cleanup = timeago('.timeago', { locale: 'es' });
 *
 * // Later when you need to stop updates
 * cleanup();
 * ```
 *
 * @param selector  - CSS selector to find elements that should display relative time.
 * @param options   - Configuration options.
 * @returns A cleanup function that stops all updates and disconnects the observer.
 */
export function timeago(selector: string, options?: TimeagoOptions): () => void {
    const cache = new Map<HTMLElement, TimeagoMetadata>();
    const formatter = new Intl.RelativeTimeFormat(options?.locale || undefined, { numeric: "auto" });

    // Matches the tracked elements with the selector and returns true if there are new ones.
    // The whole document is searched, because a change of one element can affect others:
    // with ".list time", a class of the list decides whether the elements inside it match.
    const sync = (): boolean => {
        const found = new Set<Element>(document.querySelectorAll(selector));
        let added = false;

        for (let el of cache.keys()) {
            found.has(el) || cache.delete(el);
        }

        for (let el of found) {
            if (el instanceof HTMLElement && !cache.has(el)) {
                const date = extract_date_value(el);
                if (date) {
                    cache.set(el, { date, next: 0, unit: "second" });
                    added = true;
                }
            }
        }

        return added;
    }

    let task_id: number | undefined;

    const execute_task = (timeout: number = 0) => {
        clearInterval(task_id);

        task_id = setTimeout(() => {
            const time = Date.now();
            const now = Math.floor(time / 1000);

            // The time when the computer sleeps may not count toward the timeout, so a long one would fire late.
            // Waking up at least once a minute corrects the text soon after the sleep.
            let min = 60;

            for (let [el, meta] of cache) {
                const seconds = Math.ceil((meta.date.getTime() - time) / 1000);
                const next = calc_next_interval(seconds);
                min = Math.min(min, next);

                if (now >= meta.next) {
                    const [distance, unit] = calc_distance(seconds);

                    el.textContent = formatter.format(distance, unit);

                    meta.unit = unit;
                    meta.next = next + now;
                }
            }

            // With nothing to update, the timer stops until the observer finds a new element.
            cache.size && execute_task(min);
        }, timeout * 1000);
    }

    const observer = new MutationObserver(records => {
        for (let r of records) {
            if (r.attributeName === "datetime" || r.attributeName === "data-datetime") {
                // The date is read again when the element is added back.
                cache.delete(r.target as HTMLElement);
            }
        }

        sync() && execute_task();
    });

    sync() && execute_task();

    // Any attribute can be a part of the selector, so they aren't filtered.
    observer.observe(document, {
        childList: true,
        subtree: true,
        attributes: true
    });

    return () => {
        clearTimeout(task_id);
        observer.disconnect();
    };
}

function extract_date_value(el: HTMLElement): Date | null {
    const value = el.getAttribute("datetime")
        ?? el.dataset["datetime"]
        ?? "";

    const date = new Date(
        /^\d+$/.test(value) ? +value : value
    );

    return isNaN(date.getTime()) ? null : date;
}

// Returns the number of seconds until the text changes. The argument is positive for a date in the future.
function calc_next_interval(seconds: number): number {
    // The unit of the next second decides: "in 1 minute" is followed by "in 59 seconds".
    const next = Math.abs(seconds - 1);
    const step = next < 60 ? 1 : next < 3600 ? 60 : next < 86400 ? 3600 : 86400;

    // The argument only decreases, so the text changes at the nearest multiple of the step below it.
    return (seconds % step + step) % step || step;
}

// The result must depend only on the number of whole units that calc_next_interval waits for,
// so weeks, months, and years are calculated from days.
function calc_distance(seconds: number): [distance: number, unit: Intl.RelativeTimeFormatUnit] {
    // Average days per year: 97 leap days in 400 year
    // (365 * 400 + 97) / 400 == 365.2425
    const DaysInYear = 365.2425;
    const DaysInMonth = DaysInYear / 12;
    const DaysInWeek = 7;

    const { abs, ceil } = Math;
    const minutes = ceil(seconds / 60);
    const hours = ceil(seconds / 3600);
    const days = ceil(seconds / 86400);

    // Rounding up makes a date in 8 days "in 2 weeks", so large units are rounded to the nearest.
    const round = seconds > 0 ? Math.round : ceil;

    // The rounded value is compared, so it is "in 1 hour" rather than "in 60 minutes".
    if (abs(seconds) < 60) return [seconds, "second"];
    if (abs(minutes) < 60) return [minutes, "minute"];
    if (abs(hours) < 24) return [hours, "hour"];
    if (abs(days) < DaysInWeek) return [days, "day"];
    if (abs(days) < DaysInMonth) return [round(days / DaysInWeek), "week"];
    if (abs(days) < DaysInYear) return [round(days / DaysInMonth), "month"];

    return [round(days / DaysInYear), "year"];
}
