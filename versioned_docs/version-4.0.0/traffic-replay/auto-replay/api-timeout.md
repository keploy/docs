---
id: api-timeout
title: API timeout
pagination_label: Auto-replay API timeout
description: "The auto-replay API timeout: how long a replay waits for your app to answer each test, its 10-second default, and when to raise it."
keywords:
  - api timeout
  - auto replay
  - slow endpoints
---

**API timeout (seconds)** is how long a replay waits for your app to answer **each test**. It's **10 seconds** by default.

It isn't about how long the app takes to start. That's the [initial delay](/traffic-replay/auto-replay/initial-delay/).

| Setting           | Waits for                               | Default    |
| ----------------- | --------------------------------------- | ---------- |
| **Initial delay** | The app to start, before the first test | 10 seconds |
| **API timeout**   | The app's answer to one test            | 10 seconds |

## When to raise it

Raise it when some endpoints are slow on purpose, such as reports, exports or bulk jobs, and need longer than 10 seconds to answer. Otherwise leave it as it is.

## Set it

In **Start Recording**, step **Auto replay**, open **Advanced settings** and enter the seconds in **API timeout**. The Console saves it with the deployment.

<Screenshot src="/img/traffic-replay/console/auto-replay-advanced.webp" alt="Advanced settings of the Auto replay step: API timeout, the CPU and memory Override, Mongo password, and Freeze time switched on" width="560" />

## Replays from the CLI

`keploy cloud replay` has its own `--api-timeout`, 5 seconds by default. See the [`keploy cloud` reference](/traffic-replay/cli-keploy-cloud/).
