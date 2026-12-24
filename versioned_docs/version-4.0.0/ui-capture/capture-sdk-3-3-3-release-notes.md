---
id: capture-sdk-3-3-3-release-notes
title: "@keploy/capture-sdk 3.3.3 release notes"
sidebar_label: UI Capture SDK 3.3.3 release notes
description: What changes in @keploy/capture-sdk 3.3.3, the Keploy UI Capture browser SDK, from 3.3.2, fast-skipping absent credential forms in the KMP redaction matcher while keeping scrubbed output identical.
tags:
  - UI capture
  - capture SDK
  - release notes
keywords:
  - UI capture
  - capture SDK
  - "@keploy/capture-sdk"
  - "3.3.3"
  - release notes
  - upgrade
  - privacy
  - redaction
toc_max_heading_level: 3
---

3.3.3 is published under the npm `latest` tag. A project that depends on
`^3.3.0`, `^3.2.0` or `^3.1.0` (or `^3`) gets it the next time its
lockfile is updated (for example `npm update`, or an install with no
lockfile). To stay on 3.3.2, pin `3.3.2`.

There are **no breaking changes from 3.3.2**. Nothing in the public API
was removed or renamed, no options or defaults changed, no new error or
warning codes were added, and TypeScript code written against 3.3.2 compiles
unchanged. From 3.3.0 or earlier, a class that extends `CaptureError` must
reorder its `super(...)` arguments: see the
[3.3.1 release notes](./capture-sdk-3-3-1-release-notes.md#capture-error-constructor).
If you are upgrading from an earlier 3.x release, read the
[3.3.2 release notes](./capture-sdk-3-3-2-release-notes.md),
[3.3.1 release notes](./capture-sdk-3-3-1-release-notes.md), and
[3.3.0 release notes](./capture-sdk-3-3-0-release-notes.md) first.

This package records. Keploy turns the recordings into deduplicated
flows and, in beta, into Playwright tests that replay recorded journeys
against recorded mocks. Generating and running those tests is Keploy's
side, not the SDK's: nothing in this package generates or runs a test.

## Behaviour changes and fixes

### 1. Fast-skip absent credential forms during redaction

In 3.3.2 and earlier, the KMP matcher scanned the full input string for
each encoded form of a known secret even when that form did not appear
in the text.

In 3.3.3, the matcher checks for absent forms first with a native
`indexOf` fast path and streams found ranges into a single array.
Scrubbed output is unchanged, while CPU time drops on large payloads
when many secret forms are registered.

## Size

Measured on the 3.3.3 build with Node's `zlib.gzipSync` (the same check
the package runs before publish; rrweb not included):

- `dist/index.mjs`: about **40.9 kB gzipped** (budget 40,960 B);
- `dist/index.js` (CommonJS): **41.1 kB gzipped** (budget 41,316 B);
- `dist/index.bundler.mjs` (the `module` field build): **40.9 kB gzipped**
  (budget 40,960 B).

All builds stay within the unraised 3.1.0 budgets. The lazy chunks and
worker are unchanged from 3.3.2:

- `dist/body-redact.mjs`: about 9.8 kB gzipped, requested at `init()`
  beside rrweb for captures that record bodies;
- `dist/body-worker.js`: about 9.4 kB gzipped, started in the next idle
  period after rrweb loads;
- `dist/strict-attributes.mjs`: about 1.3 kB gzipped (1.5 kB CommonJS),
  under `privacyMode: "strict"` only;
- `dist/request-term.mjs`: about 1.2 kB gzipped (1.4 kB CommonJS), on
  pages that send a body that could be GraphQL.
