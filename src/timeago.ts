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
            let now = Math.floor(Date.now() / 1000);
            let min = Number.MAX_SAFE_INTEGER;

            for (let [el, meta] of cache) {
                const next = calc_next_interval(now - (meta.date.getTime() / 1000));
                min = Math.min(min, next);

                if (now >= meta.next) {
                    const [distance, unit] = calc_distance(meta.date);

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

function calc_next_interval(distance: number): number {
    let interval = 1;
    let remaining_seconds = (distance = Math.abs(distance));

    for (let v of [60, 60, 24]) {
        if (distance >= v) {
            distance /= v;
            interval *= v;
        }
        else {
            break;
        }
    }

    remaining_seconds = remaining_seconds % interval;
    remaining_seconds = remaining_seconds ? interval - remaining_seconds : interval;
    return Math.ceil(remaining_seconds);
}

function calc_distance(date: Date): [distance: number, unit: Intl.RelativeTimeFormatUnit] {
    // Average days per year: 97 leap days in 400 year
    // (365 * 400 + 97) / 400 == 365.2425
    const DaysInYear = 365.2425;
    const SecondsInMinute = 60;
    const SecondsInHour = 60 * SecondsInMinute;
    const SecondsInDay = 24 * SecondsInHour;
    const SecondsInWeek = 7 * SecondsInDay;
    const SecondsInYear = DaysInYear * SecondsInDay;
    const SecondsInMonth = SecondsInYear / 12;

    const ceil = Math.ceil;
    const seconds = ceil((date.getTime() - Date.now()) / 1000);
    const seconds_abs = Math.abs(seconds);

    if (seconds_abs < SecondsInMinute) return [seconds, "second"];
    if (seconds_abs < SecondsInHour) return [ceil(seconds / SecondsInMinute), "minute"];
    if (seconds_abs < SecondsInDay) return [ceil(seconds / SecondsInHour), "hour"];
    if (seconds_abs < SecondsInWeek) return [ceil(seconds / SecondsInDay), "day"];
    if (seconds_abs < SecondsInMonth) return [ceil(seconds / SecondsInWeek), "week"];
    if (seconds_abs < SecondsInYear) return [ceil(seconds / SecondsInMonth), "month"];

    return [ceil(seconds / SecondsInYear), "year"];
}
