---
id: initial-delay
title: Initial delay
description: "The auto-replay initial delay: how long Keploy waits before a replay starts, so the app has time to come up, and how to set it."
keywords:
  - auto replay initial delay
  - start recording
---

**Initial delay (seconds)** is how long Keploy waits before an auto-replay starts. It gives the replayed app time to start up before the first test is sent.

## Set it

In **Start Recording**, step **Auto replay**, enter a number of seconds in **Initial delay**. It's **10 seconds** by default.

The field shows 0, and Keploy treats 0 as 10 seconds. So a replay always waits before its first test: you can raise the delay, but you can't turn it off.

<Screenshot src="/img/traffic-replay/console/record-auto-replay.webp" alt="The Auto replay step of Start Recording: Initial delay, Auto replay interval of 5 minutes, Mock noise detection and Advanced settings" width="560" />

## When to raise it

- **The app is slow to start,** such as a JVM app that warms up, or one that loads data at startup. Early tests then fail because nothing answers yet.
- **The first tests of each round fail, and later ones pass.** That's the app still starting.

## Keep the interval long enough

Each auto-replay round has to fit in the [interval](/traffic-replay/auto-replay/interval/). The Console checks that the interval is at least the delay you typed plus 5 seconds for each recorded pod. It uses the number in the field: a field left at 0 counts as 0 here, even though the replay then waits 10 seconds. If the interval is too short, starting the recording fails with "Auto replay interval too short", and the minimum it needs.

## Manual replays

The **Replay** dialog has its own **Initial delay (seconds)**. It works the same way: the field shows 0, and the replay waits 10 seconds. From the CLI, `keploy cloud replay` takes `--delay`; see the [`keploy cloud` reference](/traffic-replay/cli-keploy-cloud/).
