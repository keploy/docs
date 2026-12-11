---
id: capture-sdk-3-3-1-release-notes
title: "@keploy/capture-sdk 3.3.1 release notes"
sidebar_label: UI Capture SDK 3.3.1 release notes
description: What changes in @keploy/capture-sdk 3.3.1, the Keploy UI Capture browser SDK, from 3.3.0, including linear-time URL scanning in Firefox body redaction, anchored async init refusal backoff and boot-metadata timing on answered early requests.
tags:
  - UI capture
  - capture SDK
  - release notes
keywords:
  - UI capture
  - capture SDK
  - "@keploy/capture-sdk"
  - "3.3.1"
  - release notes
  - upgrade
  - Firefox
  - body redaction
  - backoff
toc_max_heading_level: 3
---

3.3.1 is a patch release of `@keploy/capture-sdk` (superseded by
[3.3.2](./capture-sdk-3-3-2-release-notes.md) and
[3.3.3](./capture-sdk-3-3-3-release-notes.md)). A project that depends on
`^3.3.0` (or `^3`) picks up the 3.3.x series when its lockfile is
updated.

Nothing in the public options or runtime API was removed or renamed, no options
or defaults changed, and no new error or warning codes were added. One
TypeScript change: `CaptureError`'s protected constructor now takes
`(code, message, evidence, status?, server?)` instead of
`(code, message, status, server, evidence)`. The SDK's own errors are
unaffected; a class of yours that extends `CaptureError` and calls `super(...)`
with positional arguments no longer compiles until you reorder them. If you are
upgrading from 3.2.0 or earlier, read the
[3.3.0 release notes](./capture-sdk-3-3-0-release-notes.md) first.

This package records. Keploy turns the recordings into deduplicated
flows and, in beta, into Playwright tests that replay recorded journeys
against recorded mocks. Generating and running those tests is Keploy's
side, not the SDK's: nothing in this package generates or runs a test.

## Behaviour changes and fixes

### 1. Linear-time URL scanning in body redaction (fixes Firefox recursion overflow)

In 3.3.0 and earlier, URL scheme scanning during body redaction could
backtrack heavily on multi-megabyte strings containing long runs of
letters (such as large GraphQL responses), triggering SpiderMonkey's
`InternalError: too much recursion` inside Firefox's body redaction Web
Worker and causing recorded exchanges to be dropped.

In 3.3.1:

- **Anchored scheme matching.** The URL span scanner anchors its scheme
  match with a bounded lookbehind (`(?<=([a-z][a-z0-9+.-]{0,31})):[/\\]{2}`)
  clamped to the previous search offset, keeping scanning strictly linear
  and non-overlapping.
- **Bounded whole-URL check.** Body redaction replaces its unbounded
  whole-URL regex with a bounded scheme start check and linear-time
  `isWholeUrl()` check.

### 2. Anchored async `init()` refusal backoff under CPU contention

When `KeployCapture.init()` fails asynchronously (for example, when
`rrweb` or `strict-attributes` cannot be loaded on a slow network or
CPU-contended machine), 3.3.1 records `performance.now()` before awaiting
the async startup and measures the refusal pacing window from that start
timestamp. Repeated async refusals now double their backoff consistently
instead of resetting to zero when the failed import took longer than the
quiet window.

### 3. Boot-metadata timing on answered early requests

The recorder now marks boot metadata when an early network exchange is
answered rather than merely started, aligning boot-window attribution
with completed startup responses.

### 4. `CaptureError` protected constructor parameter order {#capture-error-constructor}

`CaptureError`'s protected constructor now takes
`(code, message, evidence, status?, server?)` with optional `status` and
`server` arguments instead of `(code, message, status, server, evidence)`.
Callers that only catch or inspect `CaptureError` instances (including all of
the SDK's built-in error classes) are unaffected. If your own TypeScript code
defines a subclass extending `CaptureError` and passes positional arguments to
`super(...)`, reorder the arguments so `evidence` comes third.

## Size

Measured on the 3.3.1 build with Node's `zlib.gzipSync` (the same check
the package runs before publish; rrweb not included):

- `dist/index.mjs`: about **40.9 kB gzipped** (40,943 B at the repository
  placeholder version; budget 40,960 B);
- `dist/index.js` (CommonJS): **41.1 kB gzipped** (budget 41,316 B);
- `dist/index.bundler.mjs` (the `module` field build): **40.9 kB gzipped**
  (budget 40,960 B).

All builds stay within the unraised 3.1.0 budgets. The lazy chunks and
worker are:

- `dist/body-redact.mjs`: about 9.8 kB gzipped, requested at `init()`
  beside rrweb for captures that record bodies;
- `dist/body-worker.js`: about 9.4 kB gzipped, started in the next idle
  period after rrweb loads;
- `dist/strict-attributes.mjs`: about 1.3 kB gzipped (1.5 kB CommonJS),
  under `privacyMode: "strict"` only;
- `dist/request-term.mjs`: about 1.2 kB gzipped (1.4 kB CommonJS), on
  pages that send a body that could be GraphQL.
