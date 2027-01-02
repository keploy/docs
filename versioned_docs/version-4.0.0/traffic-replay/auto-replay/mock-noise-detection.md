---
id: mock-noise-detection
title: Mock noise detection
description: "Mock noise detection learns the request-body fields that change between recording and replay, and marks them as noise on the matching mocks so they keep matching."
keywords:
  - mock noise detection
  - noise
  - auto replay
---

Request-body noise learning is **built in by default** during Pass 1 of auto-replay as part of Keploy's exact matching and learning path. The legacy `mockNoiseDetection` / `schemaNoiseDetection` switch and `--mock-noise-detection` / `--schema-noise-detection` CLI flags have been removed because Pass 1 learns changing request fields automatically. Older configurations or API calls that still send those keys are accepted and ignored.

## What it does

When your app calls a dependency during a replay, Keploy matches the outgoing request against the recorded mocks using exact matching after applying learned and configured noise rules. If the request body carries a value that changes on every call, such as a timestamp, a random ID, or a nonce, Pass 1 of auto-replay **learns the request-body fields that change** between recording and replay and **saves them as noise on the matched mocks** so Pass 2 and later replays keep matching.

It's different from response noise: response noise makes a test's response comparison ignore a field, whereas mock noise applies to the **requests your app sends** to its dependencies.

## What is never learned as noise

Auto-replay only learns changing values on calls that **match a recorded call**. A call that was **never recorded anywhere** (not in any test, at start-up, or between tests) is never learned or ignored as noise:

- **In Pass 1 of auto-replay:** Keploy rejects the test and names the call, even if your app still returned the expected response, and does not run the test again in Pass 2.
- **In a normal replay:** Keploy refuses the call and **fails the test as a new call** (naming the operation and its target), for **both reads and writes**, even if the response still matches.
- **On older recordings made before this release:** recordings that have not been through the two-pass auto-replay yet show an unrecorded **read** as a **warning** asking you to run auto-replay once (when the response still matches and all of the test's own recorded calls were made). Unrecorded writes, changed calls, and wrong responses still fail right away. Once auto-replay has run once, every never-recorded call fails the test. See [Exact matching by default](/concepts/versions-and-compatibility/#exact-matching-by-default).

## Manual and CI replays

In manual and CI replays, exact matching already rejects any candidate mock whose outgoing request drifted on a field outside its learned or user-configured noise. **Strict mock noise** in the Console's **Replay** dialog (off by default; `--mock-noise-strict` or `--schema-noise-strict` on `keploy cloud replay`) is kept for compatibility. The legacy auto-replay toggle flags (`--auto-replay-mock-noise-strict` and `--auto-replay-schema-noise-strict`) have been removed because Pass 1 learns changing request fields automatically and Pass 2 enforces exact matching.

## Set noise yourself

When you already know which fields change, list them in [Noise fields](/traffic-replay/auto-replay/noise/) instead of waiting for auto-replay to learn them.
