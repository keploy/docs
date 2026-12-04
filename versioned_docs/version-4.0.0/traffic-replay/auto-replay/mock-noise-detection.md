---
id: mock-noise-detection
title: Mock noise detection
description: "Mock noise detection learns the request-body fields that change between recording and replay, and marks them as noise on the matching mocks so they keep matching."
keywords:
  - mock noise detection
  - noise
  - auto replay
---

**Mock noise detection** is off by default. Turn it on when tests fail during auto-replay because a **mock didn't match**, and the reason is a field that changes on every call.

## What it does

When your app calls a dependency during a replay, Keploy matches the outgoing request against the recorded mocks. If the request body carries a value that's different every time, such as a timestamp, a random ID or a nonce, the replayed request no longer matches the recorded one.

With mock noise detection on, auto-replay **learns the request-body fields that drift** between the recording and the replay, and **saves them as noise on the matched mocks**. Later replays ignore those fields when matching, so the mock is still found.

It's different from the noise auto-replay always learns: that noise is in your app's **responses**, and makes a test's comparison ignore a field. Mock noise detection is about the **requests your app sends** to its dependencies.

## Turn it on

In **Start Recording**, step **Auto replay**, switch on **Mock noise detection**. The Console saves it with the deployment.

<Screenshot src="/img/traffic-replay/console/record-auto-replay.webp" alt="The Auto replay step of Start Recording: Initial delay, Auto replay interval of 5 minutes, Mock noise detection and Advanced settings" width="560" />

## Manual replays

The **Replay** dialog has **Strict mock noise** instead, off by default. It goes the other way: the replay **fails** on request-body fields that drift and aren't already learned noise, instead of learning them.

## Set noise yourself

When you already know which fields change, list them in [Noise fields](/traffic-replay/auto-replay/noise/) instead of waiting for auto-replay to learn them.
