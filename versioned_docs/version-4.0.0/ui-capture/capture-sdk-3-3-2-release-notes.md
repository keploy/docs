---
id: capture-sdk-3-3-2-release-notes
title: "@keploy/capture-sdk 3.3.2 release notes"
sidebar_label: UI Capture SDK 3.3.2 release notes
description: What changes in @keploy/capture-sdk 3.3.2, the Keploy UI Capture browser SDK, from 3.3.1, preventing ignored requests from triggering body-worker startup and avoiding duplicate body-worker preparation while a worker start is in flight.
tags:
  - UI capture
  - capture SDK
  - release notes
keywords:
  - UI capture
  - capture SDK
  - "@keploy/capture-sdk"
  - "3.3.2"
  - release notes
  - upgrade
  - body worker
  - network capture
toc_max_heading_level: 3
---

3.3.2 is a patch release of `@keploy/capture-sdk` (superseded by
[3.3.3](./capture-sdk-3-3-3-release-notes.md)). A project that depends on
`^3.3.0`, `^3.2.0` or `^3.1.0` (or `^3`) picks up the 3.3.x series when its
lockfile is updated (for example `npm update`, or an install with no
lockfile). To stay on 3.3.1, pin `3.3.1`.

There are **no breaking changes from 3.3.1**. Nothing in the public API
was removed or renamed, no options or defaults changed, no new error or
warning codes were added, and TypeScript code written against 3.3.1 compiles
unchanged. From 3.3.0 or earlier, a class that extends `CaptureError` must
reorder its `super(...)` arguments: see the
[3.3.1 release notes](./capture-sdk-3-3-1-release-notes.md#capture-error-constructor).
If you are upgrading from an earlier 3.x release, read the
[3.3.1 release notes](./capture-sdk-3-3-1-release-notes.md) and
[3.3.0 release notes](./capture-sdk-3-3-0-release-notes.md) first.

This package records. Keploy turns the recordings into deduplicated
flows and, in beta, into Playwright tests that replay recorded journeys
against recorded mocks. Generating and running those tests is Keploy's
side, not the SDK's: nothing in this package generates or runs a test.

## Behaviour changes and fixes

### 1. Ignored requests no longer trigger body-worker preparation

In 3.3.1 and earlier, the `fetch` interceptor checked admission (which
triggers lazy body-redaction chunk and Web Worker preparation) before
checking whether the target URL was ignored. As a result, ignored calls
such as the SDK's own ingest `POST` requests could re-arm body-worker
preparation unnecessarily.

In 3.3.2, the ignored-URL check runs before admission on `fetch` calls,
so ignored requests return immediately without arming body-redaction or
worker startup.

### 2. Skip redundant body-worker scheduling while a worker start is in flight

`prepareSoon()` now returns early when the main-thread redaction module
is loaded and a Web Worker start is already underway, preventing
duplicate idle or task schedules while `dist/body-worker.js` is booting.

## Size

Measured on the 3.3.2 build with Node's `zlib.gzipSync` (the same check
the package runs before publish; rrweb not included):

- `dist/index.mjs`: about **40.9 kB gzipped** (budget 40,960 B);
- `dist/index.js` (CommonJS): **41.1 kB gzipped** (budget 41,316 B);
- `dist/index.bundler.mjs` (the `module` field build): **40.9 kB gzipped**
  (budget 40,960 B).

All builds stay within the unraised 3.1.0 budgets. The lazy chunks and
worker are unchanged from 3.3.1:

- `dist/body-redact.mjs`: about 9.8 kB gzipped, requested at `init()`
  beside rrweb for captures that record bodies;
- `dist/body-worker.js`: about 9.4 kB gzipped, started in the next idle
  period after rrweb loads;
- `dist/strict-attributes.mjs`: about 1.3 kB gzipped (1.5 kB CommonJS),
  under `privacyMode: "strict"` only;
- `dist/request-term.mjs`: about 1.2 kB gzipped (1.4 kB CommonJS), on
  pages that send a body that could be GraphQL.
