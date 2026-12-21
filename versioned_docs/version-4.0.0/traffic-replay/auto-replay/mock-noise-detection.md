---
id: mock-noise-detection
title: Mock noise detection
description: "Mock noise detection learns the request-body fields that change between recording and replay, and marks them as noise on the matching mocks so they keep matching."
keywords:
  - mock noise detection
  - noise
  - auto replay
---

Request-body noise learning is **built in by default** during Pass 1 of auto-replay as part of Keploy's exact matching and learning path. The legacy `mockNoiseDetection` / `schemaNoiseDetection` switch and `--mock-noise-detection` / `--schema-noise-detection` CLI flags have been removed with no opt-out by design because Pass-1 proven learning replaces legacy request-body noise detection. Older API callers or saved rows that still send those keys are accepted and ignored (with a deprecation log on `test_config_overrides`).

## What it does

When your app calls a dependency during a replay, Keploy matches the outgoing request against the recorded mocks using exact matching after applying learned and configured noise rules. If the request body carries a value that changes on every call, such as a timestamp, a random ID, or a nonce, auto-replay's Pass-1 learn step **learns the request-body fields that drift** between recording and replay and **saves them as noise on the matched mocks** so Pass 2 and later replays keep matching.

It's different from response noise: response noise makes a test's response comparison ignore a field, whereas mock noise applies to the **requests your app sends** to its dependencies.

For pre-upgrade recordings whose `mappings.yaml` lacks both `recordedWith: [s12-routing]` and `recordedWith: [proven-migrated]` (or mappingless sets on disk), `keploy record`'s same-build auto-replay (in Enterprise) and open-source `keploy test` automatically run a one-time learn pass and stamp `recordedWith: [proven-migrated]` so existing test suites continue working without a manual re-record.

## Manual replays

In the Console's **Replay** dialog, **Strict mock noise** rejects any candidate mock whose outgoing request drifted on a field outside its learned or user-configured noise.

## Set noise yourself

When you already know which fields change, list them in [Noise fields](/traffic-replay/auto-replay/noise/) instead of waiting for auto-replay to learn them.
