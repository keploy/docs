---
id: agent-resources
title: Agent CPU and memory
pagination_label: Recording agent CPU and memory
description: "The CPU and memory Keploy's recording agent may use: the memory limit, CPU request, Unrestricted Mode, the per-call memory cap and recording capacity, and which to raise when a recording pauses or misses traffic."
keywords:
  - keploy agent memory limit
  - cpu request
  - unrestricted mode
  - recording capacity
---

While it records, Keploy's agent runs with its own CPU and memory limits. The defaults suit most services. Change them only when a recording shows one of the signs below.

## What to raise, and when

| You see                                                                              | Raise                                                                                            |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| The recording pauses, or misses large responses                                      | **Max Memory Per API Call**, the **Keploy Agent Memory Limit**, or turn on **Unrestricted Mode** |
| Bursty traffic is missing from the recording                                         | **Concurrent Recording Capacity**                                                                |
| "Low-latency capture needs a Keploy agent memory limit of at least 288 MB (it is N)" | **Keploy Agent Memory Limit**, or turn **Low-latency capture** off                               |

## The settings

In **Start Recording**, step **Record config**, open **Advanced settings**.

| Setting                                | Default                   | What it's for                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Keploy Agent Memory Limit** (MB)     | 600                       | Memory for the recording agent. Despite its name, the value sets the agent's memory **request**, and the limit is twice that: the default 600 gives a 600 MiB request and a 1200 MiB limit. If you clear the field, or start the recording from the CLI with nothing saved, the agent gets a 512 MiB request and a 1 GiB limit. Low-latency capture needs at least 288. In DaemonSet mode the app's pod has no agent, and the field sets the auto-replay pod's memory instead. |
| **Keploy Agent CPU Request** (cores)   | The cluster's default (1) | Keep it at 1 or higher.                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Unrestricted Mode** (recording only) | Off                       | Sidecar mode only. Runs the agent with no CPU or memory requests or limits, for heavy recordings that pause on the memory limit. The agent then has no memory reserved, so Kubernetes may evict the pod first under memory pressure. Auto-replay still uses the limits above.                                                                                                                                                                                                  |
| **Max Memory Per API Call** (MiB)      | 64                        | Raise it if large responses leave recordings incomplete. Can't exceed the agent's memory limit.                                                                                                                                                                                                                                                                                                                                                                                |
| **Concurrent Recording Capacity**      | 1024                      | Slots for recording chunks in flight, 64 to 65536. Raise it if bursty traffic drops recordings.                                                                                                                                                                                                                                                                                                                                                                                |
| **Concurrent Sampling**                | 5                         | How many concurrent samples Keploy considers for recording.                                                                                                                                                                                                                                                                                                                                                                                                                    |

## Unrestricted Mode, before you turn it on

It removes the agent's CPU and memory requests and limits for the recording, which helps a heavy recording that keeps pausing. The trade-off is in the cluster: the agent no longer has memory reserved for it, so when a node runs short of memory, Kubernetes may evict the app's pod first. It applies in sidecar mode, where the agent runs inside your app's pod. In DaemonSet mode the app's pod has no agent.

## The replay pod

Auto-replay runs in a pod of its own, with its own CPU and memory. See [CPU and memory](/traffic-replay/auto-replay/cpu-and-memory/).
