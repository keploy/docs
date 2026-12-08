---
id: telemetry-passthrough
title: Telemetry and egress passthrough
sidebar_label: Telemetry passthrough
description: "Keep metrics, tracing and other telemetry calls out of a Keploy recording: the skip, recordOne and off actions, the built-in rules, and custom ports and hosts."
keywords:
  - telemetry passthrough
  - egress
  - skip
  - recordOne
---

Your app talks to more than its real dependencies. It also sends **telemetry**: metrics, traces, logs. Those calls say nothing about how the app behaves, and recording them fills a test set with mocks no test needs.

Passthrough rules decide what Keploy does with those calls. **You usually change nothing here:** Keploy's built-in rules already cover the common exporters.

## What a rule does

Each rule matches some outgoing calls, and gives them one of three actions:

| Action        | What happens to the calls it matches |
| ------------- | ------------------------------------ |
| **skip**      | Never recorded                       |
| **recordOne** | One exchange is kept                 |
| **off**       | Recorded normally                    |

## The built-in rules

They apply automatically. The dialog names the set in use, such as "Built-in defaults v4, 13 rules".

## Add your own

In **Start Recording**, step **Record config**, open **Advanced settings**. Under **Telemetry / egress passthrough**:

- **Custom ports:** match calls by the port they go to.
- **Custom hosts (glob):** match calls by host, with `*` wildcards.

Add one when your own telemetry endpoint isn't in the built-in set, and its calls show up as mocks you don't want.

## Related

- [Async egress lanes](/traffic-replay/record-traffic/async-egress-lanes/): for background calls you **do** want replayed.
- [Filters](/running-keploy/recording-filters/): to include or exclude the requests your app **receives**.
