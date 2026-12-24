---
id: advanced-settings
title: Advanced recording settings
sidebar_label: Advanced settings
pagination_label: Advanced recording settings
description: "Every advanced setting of Record config at a glance: what each one is for, when to change it, and the page that explains it."
keywords:
  - advanced settings
  - secret protection
  - agent memory limit
  - async egress lanes
  - worker mocks
---

**Advanced settings** is the collapsed section at the bottom of the **Record config** step of **Start Recording**. Most recordings never open it. This page lists everything in it, in the order the dialog shows it.

<Screenshot src="/img/traffic-replay/console/record-config-advanced.webp" alt="Advanced settings of Record config: Telemetry / egress passthrough with its built-in rules, custom ports and hosts, and Async egress lanes" width="620" />

## Everything in it

| Setting                                                                                                 | What it's for                                                  | Change it when                                                                  |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [Low-latency capture](/traffic-replay/record-traffic/record-config/#low-latency-capture) (sidecar mode) | Reads traffic with eBPF, so requests never pass through Keploy | A policy blocks privileged sidecars, or your app uses a path it doesn't capture |
| [Telemetry passthrough](/traffic-replay/record-traffic/telemetry-passthrough/)                          | Keeps metrics and tracing calls out of the recording           | Your own telemetry endpoint shows up as mocks                                   |
| [Async egress lanes](/traffic-replay/record-traffic/async-egress-lanes/)                                | Calls your app makes on its own schedule                       | Replays fail because a background call ran out of mocks                         |
| [Worker-mock rules](/traffic-replay/record-traffic/worker-mock-rules/)                                  | Calls made once per worker process                             | A startup call is missing for some tests at replay                              |
| [Client TLS key, SCRAM shim, TLS passthrough](/traffic-replay/record-traffic/tls-and-auth/)             | Encrypted dependency calls that need extra setup               | A dependency uses mutual TLS or SCRAM-SHA-256-PLUS                              |
| [Agent CPU and memory](/traffic-replay/record-traffic/agent-resources/)                                 | What the recording agent may use                               | A recording pauses, or misses large responses                                   |
| [Secret protection](/traffic-replay/record-traffic/secret-protection/)                                  | Keeps API keys, tokens and passwords out of recorded tests     | Your traffic carries real credentials                                           |
| [Capture Packets, Debug Bundle, Debug Logs](/traffic-replay/record-traffic/debugging/)                  | Extra evidence for a failing recording                         | You're debugging, or Keploy support asks                                        |

## Where to start

- **Recording real traffic with credentials in it?** Read [Secret protection](/traffic-replay/record-traffic/secret-protection/) first.
- **Tests turning unreplayable?** [Async egress lanes](/traffic-replay/record-traffic/async-egress-lanes/) and [Worker-mock rules](/traffic-replay/record-traffic/worker-mock-rules/) are the two that fix it.
- **Everything else** can stay as it is until a recording shows a problem.

## Troubleshooting

- **"Low-latency capture needs a Keploy agent memory limit of at least 288 MB (it is N)".** Raise **Keploy Agent Memory Limit**, or turn **Low-latency capture** off.
- **The recording pauses or misses large responses.** Raise **Max Memory Per API Call**, the agent's memory limit, or turn on **Unrestricted Mode**. See [Agent CPU and memory](/traffic-replay/record-traffic/agent-resources/).
- **Bursty traffic is missing from the recording.** Raise **Concurrent Recording Capacity**.
- **A mutual-TLS database's calls aren't recorded.** In sidecar mode, turn **Low-latency capture** off and upload the **Client TLS Private Key**.
