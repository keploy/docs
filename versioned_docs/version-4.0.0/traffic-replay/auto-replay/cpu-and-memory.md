---
id: cpu-and-memory
title: CPU and memory
pagination_label: Auto-replay CPU and memory
description: "How much CPU and memory an auto-replay pod gets, the Override switch that changes it, and how it relates to the recording agent's own limits."
keywords:
  - cpu request
  - memory limit
  - auto replay pod
  - resources
---

Each auto-replay runs your app in a pod of its own. By default that pod gets **the same CPU and memory as the recording**, so you don't set anything.

## When to change it

- **The replay pod is evicted or killed for memory,** while your app runs fine in its own deployment.
- **The app starts slowly or tests time out only in replays,** because the pod has less CPU than it needs.
- **The cluster is tight on resources,** and you want replays to ask for less.

## Change it

In **Start Recording**, step **Auto replay**, open **Advanced settings** and switch on **Override** under CPU and memory:

| Field            | Unit  | Notes                                               |
| ---------------- | ----- | --------------------------------------------------- |
| **CPU request**  | Cores | The cluster's default is 1. Keep it at 1 or higher. |
| **Memory limit** | MB    | The most memory the replay pod may use.             |

<Screenshot src="/img/traffic-replay/console/auto-replay-advanced.webp" alt="Advanced settings of the Auto replay step: API timeout, the CPU and memory Override, Mongo password, and Freeze time switched on" width="560" />

Switch **Override** off to go back to the recording's values.

## Two sets of limits

|            | Recording agent                                                                                                                 | Replay pod                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| What it is | Keploy's agent, while it records                                                                                                | The pod that replays the tests         |
| Set in     | **Record config**, **Advanced settings**                                                                                        | **Auto replay**, **Advanced settings** |
| Defaults   | From the Console: 600 MiB memory request, 1200 MiB limit, 1 core. From the CLI with nothing saved: 512 MiB request, 1 GiB limit | Same as the recording                  |
| Page       | [Agent CPU and memory](/traffic-replay/record-traffic/agent-resources/)                                                         | This page                              |

**Unrestricted Mode**, in Record config, applies to recording only. Auto-replay still uses limits.
