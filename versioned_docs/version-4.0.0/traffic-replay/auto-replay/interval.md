---
id: interval
title: Auto-replay interval
sidebar_label: Interval
pagination_label: Auto-replay interval
description: "How often Keploy auto-replays a recording's new tests while it records, the 5-minute default, and the minimum the Console enforces."
keywords:
  - auto replay interval
  - start recording
---

**Auto replay interval (minutes)** is the time between the end of one auto-replay round and the start of the next, while a recording runs. It's **5 minutes** by default.

Rounds keep running for as long as the recording does, so you see noisy or unreplayable tests while you can still change the recording. When the recording stops, one more round replays the tests no round has replayed yet.

## Set it

In **Start Recording**, step **Auto replay**, enter a whole number of minutes in **Auto replay interval**. The Console saves it with the deployment.

<Screenshot src="/img/traffic-replay/console/record-auto-replay.webp" alt="The Auto replay step of Start Recording: Initial delay, Auto replay interval of 5 minutes, Mock noise detection and Advanced settings" width="560" />

## Choosing a value

- **Shorter** shows you noisy or unreplayable tests sooner, while you can still change the recording.
- **Longer** runs fewer replay pods, for a busy cluster or a very long recording.

## The minimum

A round has to fit the [initial delay](/traffic-replay/auto-replay/initial-delay/) you typed, and 5 seconds for each recorded pod. The check uses the number in the field, so a delay left at 0 counts as 0 here. If the interval is shorter, starting the recording fails with:

> Auto replay interval too short: needs at least N min (delay Xs + 5s × P pods). Increase the interval.

## See the rounds

The **Active recording** page lists them under **Auto-replay rounds**, each with its time span, its tests and test sets, and how many have run. The running round's page says when the next one starts, such as "next 5 min after this one". Until the first round runs, it says "No auto-replay round yet. The first one runs once this recording has captured tests." See [Results](/traffic-replay/auto-replay/results/).
