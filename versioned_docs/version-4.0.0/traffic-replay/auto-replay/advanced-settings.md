---
id: advanced-settings
title: Advanced settings
sidebar_label: Advanced settings
pagination_label: Auto-replay advanced settings
description: "The advanced auto-replay settings: API timeout, the replay pod's CPU and memory, a Mongo password, freeze time, a replay image, environment variables, and noise fields."
keywords:
  - auto replay settings
  - replay image
  - freeze time
  - noise
---

Under **Advanced settings** in the **Auto replay** step of **Start Recording**. Leave them as they are unless a replay fails for one of the reasons below.

<Screenshot src="/img/traffic-replay/console/auto-replay-advanced.webp" alt="Advanced settings of the Auto replay step: API timeout, the CPU and memory Override, Mongo password, and Freeze time switched on" width="560" />

## API timeout

**API timeout (seconds)**, 10 by default. How long the replay waits for the app to answer each test. See [API timeout](/traffic-replay/auto-replay/api-timeout/).

## CPU and memory

Off by default: the replay pod gets the same CPU and memory as the recording. See [CPU and memory](/traffic-replay/auto-replay/cpu-and-memory/).

## Mongo password

If your app logs in to MongoDB with a password, enter it here so the replay can answer that login from the mocks. Leave it blank if your app doesn't use MongoDB, or connects without a password.

## Freeze time

**On by default.** Replays the app with its clock set to when each test was recorded, so dates and expiring tokens in responses match. See [Time freezing](/traffic-replay/auto-replay/time-freezing/).

## Replay image

**Replay image (optional)**. The image for the auto-replay pod only. Leave it blank to replay the deployment's own image. Set it to replay a different build, such as `myregistry.io/app:v1.2.3`. For Go apps, see [Time freezing](/traffic-replay/auto-replay/time-freezing/#go-apps).

## Environment variables

Override the app's environment variables for the replay, as `KEY` and `VALUE` pairs, for example to switch a feature flag for the replay only.

## Noise {#noise}

Fields you already know change on every call, so comparisons ignore them. You can set them for every test, for one test set, or for one endpoint. See [Noise fields](/traffic-replay/auto-replay/noise/).
