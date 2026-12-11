---
id: capture-sdk-3-3-0-release-notes
title: "@keploy/capture-sdk 3.3.0 release notes"
sidebar_label: UI Capture SDK 3.3.0 release notes
description: What changes in @keploy/capture-sdk 3.3.0, the Keploy UI Capture browser SDK, from 3.2.0, including data-keploy-mask stamping, continuous boot-read retention, rrweb ^2.2.2 iframe fixes, deferred booting body-worker termination in Firefox and a 15 s ingest timeout.
tags:
  - UI capture
  - capture SDK
  - release notes
keywords:
  - UI capture
  - capture SDK
  - "@keploy/capture-sdk"
  - "3.3.0"
  - release notes
  - upgrade
  - data-keploy-mask
  - rrweb
  - boot reads
toc_max_heading_level: 3
---

3.3.0 is a minor release of `@keploy/capture-sdk` (superseded by
[3.3.1](./capture-sdk-3-3-1-release-notes.md),
[3.3.2](./capture-sdk-3-3-2-release-notes.md), and
[3.3.3](./capture-sdk-3-3-3-release-notes.md)). A project that depends on
`^3.1.0` or `^3.2.0` (or `^3`) picks up the 3.3.x series when its lockfile is
updated. To stay on 3.2.0, pin `3.2.0` exactly (or pin `3.2.1` for the 15-second
ingest timeout; `~3.2.0` resolves to `3.2.1`).

There are **no breaking changes from 3.2.0**. Nothing in the public API
was removed or renamed, no options or defaults were removed, no new error
or warning codes were added, and TypeScript code written against 3.1.0 or
3.2.0 compiles unchanged. If you are upgrading from 3.1.0 or 3.0.1, read the
[3.2.0 release notes](./capture-sdk-3-2-0-release-notes.md) and
[3.1.0 release notes](./capture-sdk-3-1-0-release-notes.md) first.

This package records. Keploy turns the recordings into deduplicated
flows and, in beta, into Playwright tests that replay recorded journeys
against recorded mocks. Generating and running those tests is Keploy's
side, not the SDK's: nothing in this package generates or runs a test.

## Behaviour changes and fixes

### 1. Default `data-keploy-mask` masking and mask stamping for flow extraction

In 3.3.0, the SDK masks `[data-keploy-mask]` (except exact
`data-keploy-mask="false"`) and `[data-clarity-mask]` elements by default, and
stamps `data-keploy-mask` onto elements matched by your configured
`maskSelectors` (both top-level `maskSelectors` and `privacy.maskSelectors`,
skipping empty or invalid selectors individually) as well as `html` and `a`
elements under `privacyMode: "strict"`:

- **Stamping spans full snapshots, added subtrees, and attribute mutations.**
  Masked `href` paths, titles, names, and placeholders never leak into
  extracted selectors or generated Playwright locators.
- **Unlocks stable v6 attribute selectors on Keploy's side.** Because
  3.3.0+ recordings stamp masks onto the DOM stream, Keploy's flow
  extractor enables attribute selector rungs (`href`, `name+value`,
  `title`, `placeholder`) safely on recordings from SDK 3.3.0 and later
  while keeping masked subtrees and iframes closed.

### 2. Continuous-session boot-read retention

When `continuous: true` rolls over to a new session on a long-open page,
3.3.0 retains initial boot-time read requests (`GET` and `HEAD` responses with
`2xx`–`3xx` status, captured in the 5-second boot window, up to 16 entries and
at most 65,536 characters each) and re-emits them into subsequent sessions on a
single monotonic `performance.now()` clock with `optional: true` on the
`NetworkEvent` (served if requested at replay, never required).

Retained boot reads are evicted automatically whenever:

- `KeployCapture.stop()` or `KeployCapture.pause()` is called;
- a logout, OAuth, or token write occurs;
- a `401` response or auth navigation is observed; or
- a subsequent response for that request changes (dropping that single entry).

### 3. `rrweb` dependency upgraded to `^2.2.2`

`@keploy/capture-sdk` now depends on `rrweb` `^2.2.2` (up from `^2.1.6`):

- **Prevents duplicate iframe clicks.** Under `rrweb` 2.1.6, dynamically
  appended `srcdoc` iframes and visibility-change full snapshots over
  same-origin iframes could attach two observer sets and record every
  DOM interaction twice. `rrweb` 2.2.2 deduplicates iframe observers and
  cleans up on iframe unload.
- **Closes blocked-iframe serialization leaks.** A same-origin iframe
  matched by `privacy.blockSelectors` records zero serialized child nodes
  and zero interactions under `rrweb` 2.2.2.

If you use the SDK with no bundler, update your `rrweb` import map target
to `2.2.2` or later.

### 4. Deferred termination of still-booting body workers in Firefox

Calling `Worker.prototype.terminate()` synchronously on a body worker
before its startup handshake completed could crash the Firefox content
process when a capture stopped mid-import.

In 3.3.0, if a capture stops while `dist/body-worker.js` is still booting
and the page is not unloading, the SDK detaches its worker state
immediately and defers `terminate()` until the worker finishes booting or
errors (bounded by a 30-second timeout so a stalled script load cannot
linger). Already-running workers and page-unload flushes continue to
terminate synchronously.

### 5. 15-second `AbortController` timeout on ingest requests (from 3.2.1)

Every ingest `fetch` attempt in the transport is bounded by a 15-second
`AbortController` timeout (first introduced in the 3.2.1 patch release),
so stalled ingest connections abort cleanly and feed the circuit breaker
without hanging or leaking requests.

### 6. Shorter console log and `CaptureError.message` lines

To keep the bundle inside its 40 kB gzipped budget, 3.3.0 shortened the
`console.info`, `console.warn`, `console.error`, and `CaptureError.message`
prose for SDK errors and warnings while keeping every `KUI_E_*` code,
`evidence` field, and `remedy.docs` link unchanged. See
[UI Capture errors and warnings](./errors.md) for the current log lines.

## Size

Measured on the 3.3.0 build with Node's `zlib.gzipSync` (the same check
the package runs before publish; rrweb not included):

- `dist/index.mjs`: about **40.9 kB gzipped** (budget 40,960 B);
- `dist/index.js` (CommonJS): **41.1 kB gzipped** (budget 41,316 B);
- `dist/index.bundler.mjs` (the `module` field build): **40.9 kB gzipped**
  (budget 40,960 B).

All builds stay within the unraised 3.1.0 budgets. The lazy chunks and
worker are:

- `dist/body-redact.mjs`: about 9.7 kB gzipped (9.9 kB CommonJS),
  requested at `init()` beside rrweb for captures that record bodies;
- `dist/body-worker.js`: about 9.3 kB gzipped, started in the next idle
  period after rrweb loads;
- `dist/strict-attributes.mjs`: about 1.3 kB gzipped (1.5 kB CommonJS),
  under `privacyMode: "strict"` only;
- `dist/request-term.mjs`: about 1.2 kB gzipped (1.4 kB CommonJS), on
  pages that send a body that could be GraphQL.
