---
id: record-config
title: Record config
sidebar_label: Overview
pagination_label: Record config
description: "The settings in the Record config step of Start Recording: low latency mode, the app container, filters, static and dynamic deduplication, smart test set, and which advanced settings matter."
keywords:
  - record config
  - recording filters
  - deduplication
  - secret protection
  - low latency mode
interface_switch: true
---

The second step of **Start Recording** decides **what Keploy keeps** from the traffic, and **how its agent runs** while it records. The defaults suit a first recording; change them when a recording misses traffic, keeps too much, or holds secrets.

The Console saves these settings with the deployment, so the next recording starts from them. A recording started from the CLI starts from the same saved settings. When nothing is saved, it turns static deduplication on and leaves the rest at the defaults. Either way, **View configuration** on the **Active recording** page shows the settings a recording runs with.

<Screenshot src="/img/traffic-replay/console/record-config.webp" alt="The Record config step of Start Recording: filters, static deduplication switched on, dynamic deduplication, smart test set and advanced settings" width="640" />

## Low Latency Mode

In beta. Runs the recording agent in a mode that adds less latency to your app's requests.

**Default.** On in the Console, for a deployment with no saved settings. Off for a recording started from the CLI when nothing is saved; turn it on there with `--low-latency`.

- Shown only in sidecar mode. In DaemonSet mode the node agents capture the app as it runs, so the setting doesn't apply.
- It needs an agent memory limit of at least 288 MB (see [Agent resources](/traffic-replay/record-traffic/agent-resources/)).
- While it's on, **Client TLS Private Key** is disabled.

<CLI>

```bash
keploy k8s record start --app shop.orders --confirm --low-latency=false
```

`--low-latency` (or `--low-latency=false`) also saves the choice with the deployment's settings. Leave it out to use the saved setting.

</CLI>

## App container

Shown when the deployment's pods run more than one container. Pick the container that is your app. From the CLI, pass `--container <name>`.

## Filters

Include or exclude traffic by rules, for example to skip health checks and metrics endpoints. A new filter excludes by default. Filters your cluster's admins set for every deployment show as "N cluster-wide filters will be applied", with a link to them. See [Global filters](/traffic-replay/connect-cluster/cluster-settings/#global-filters).

Every rule type is in [Recording filters](/running-keploy/recording-filters/).

## Static deduplication

**On by default.** Drops a request while recording when one of the same shape has already been kept, so a busy endpoint doesn't fill the suite with copies. The **Active recording** page shows how many it dropped. Once a deployment has recorded tests, you can also pick which fields decide what counts as a duplicate. See [Static deduplication](/keploy-cloud/static-deduplication/).

## Dynamic deduplication

**Off by default. Java apps only.** Flags tests that run the same code path as duplicates, during auto-replay. Turning it on turns static deduplication off, and the other way round. See [Dynamic deduplication](/traffic-replay/record-traffic/dynamic-deduplication/).

## Smart test set

**Off by default.** Shown only when your organization has the feature. Deduplicates recorded flows into one persistent test set, and uses it for regression testing.

## Advanced settings

Collapsed by default, and most recordings never open it. These are the ones worth knowing:

| Setting                                                                  | Open it when                                                               |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| [Secret protection](/traffic-replay/record-traffic/secret-protection/)   | Your traffic carries API keys, tokens or passwords                         |
| [Agent CPU and memory](/traffic-replay/record-traffic/agent-resources/)  | A recording pauses, or misses large responses                              |
| [Async egress lanes](/traffic-replay/record-traffic/async-egress-lanes/) | Your app polls or pushes on its own schedule, and replays run out of mocks |
| [Worker-mock rules](/traffic-replay/record-traffic/worker-mock-rules/)   | Your app makes a call once per worker at startup                           |

All of them, with the rest, are in [Advanced settings](/traffic-replay/record-traffic/advanced-settings/).

## Read-only recording

For production clusters that refuse to give a third-party workload write access, install the chart with `--set recording.readOnly=true`. The proxy then gets a minimal RBAC role with no create, update, patch or delete rights. This needs [DaemonSet mode](/traffic-replay/connect-cluster/capture-mode/), and replays then run in a separate cluster.

## Troubleshooting

- **"Low latency mode needs a Keploy agent memory limit of at least 288 MB".** Raise **Keploy Agent Memory Limit** in [Advanced settings](/traffic-replay/record-traffic/agent-resources/), or turn Low Latency Mode off.
- **The recording pauses, or misses traffic.** See the troubleshooting list in [Advanced settings](/traffic-replay/record-traffic/advanced-settings/#troubleshooting).
