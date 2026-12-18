# @ramstack/timeago
[![NPM](https://img.shields.io/npm/v/@ramstack/timeago)](https://www.npmjs.com/package/@ramstack/timeago)
[![MIT](https://img.shields.io/github/license/rameel/ramstack.timeago.js)](https://github.com/rameel/ramstack.timeago.js/blob/main/LICENSE)

`@ramstack/timeago` is a small library that shows dates as relative time, such as "3 minutes ago" or "in 2 hours",
and keeps the text up to date. It has no dependencies and is about 1 KB minified and gzipped.

The text is formatted by the browser with
[Intl.RelativeTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/RelativeTimeFormat),
so the library contains no language data of its own.

## Installation

### Using NPM
```sh
npm install @ramstack/timeago
```

```js
import { timeago } from "@ramstack/timeago";
```

### Using CDN
```html
<script src="https://cdn.jsdelivr.net/npm/@ramstack/timeago@1/dist/timeago.min.js"></script>
```

The script defines the global function `timeago`. The ES module build is also available:

```html
<script type="module">
  import { timeago } from "https://cdn.jsdelivr.net/npm/@ramstack/timeago@1/dist/timeago.esm.min.js";
</script>
```

## Quick start

Put the date in the `datetime` attribute:

```html
<time datetime="2026-01-13T10:00:00Z"></time>
```

Then call `timeago` with a selector for the elements:

```js
const cleanup = timeago("time");
```

`timeago` replaces the text of each matching element and updates it as time passes. It follows the changes of the page:
an element is updated while it is on the page, matches the selector, and has a valid date. So elements can be added,
moved, or get another date or class later. An element that no longer matches keeps its last text.

A state that changes without a change of the page content or attributes, such as `:hover` or `:checked` in the selector,
isn't tracked.

To stop the updates, call the returned function:

```js
cleanup();
```

`timeago` needs a document, so call it in the browser. The module itself can be imported during server-side rendering.

## Dates

The date is read from the `datetime` attribute or, if there is none, from `data-datetime`. It can be:

- a date string that the [Date](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/Date#datestring)
  constructor accepts, such as an ISO 8601 date:

  ```html
  <time datetime="2026-01-13T10:00:00Z"></time>
  ```
- a Unix timestamp in milliseconds. A value that consists only of digits is always read as a timestamp:

  ```html
  <span data-datetime="1705140000000"></span>
  ```

An element with a missing or invalid date keeps its text.

## Updates

How often the text is updated depends on how far the date is from now:

| Distance           | Updated      |
|--------------------|--------------|
| Less than a minute | Every second |
| Less than an hour  | Every minute |
| Less than a day    | Every hour   |
| A day or more      | Every day    |

## API

```ts
function timeago(selector: string, options?: TimeagoOptions): () => void;
```

### selector
A CSS selector for the elements that show relative time.

### options
- `locale`: the language of the text, such as `"en"` or `"fr"`. By default, the browser's locale is used.

```js
timeago(".timeago", { locale: "es" });
```

### Returns
A function that stops the updates and the tracking of changes on the page. The elements keep their last text.

## License
This package is released under the **MIT License**.
