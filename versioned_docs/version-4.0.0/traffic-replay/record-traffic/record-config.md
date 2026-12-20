---
id: record-config
title: Record config
sidebar_label: Record config
pagination_label: Record config
description: "The settings in the Record config step of Start Recording: the app container, filters, static and dynamic deduplication, smart test set, low-latency capture, and which advanced settings matter."
keywords:
  - record config
  - recording filters
  - deduplication
  - secret protection
  - low-latency capture
interface_switch: true
---

The second step of **Start Recording** decides **what Keploy keeps** from the traffic, and **how its agent runs** while it records. The defaults suit a first recording; change them when a recording misses traffic, keeps too much, or holds secrets.

The Console saves these settings with the deployment, so the next recording starts from them. A recording started from the CLI starts from the same saved settings. When nothing is saved, it turns static deduplication on and leaves the rest at the defaults. Either way, **View configuration** on the **Active recording** page shows the settings a recording runs with.

<Screenshot src="/img/traffic-replay/console/record-config.webp" alt="The Record config step of Start Recording: filters, static deduplication switched on, dynamic deduplication, smart test set and advanced settings" width="640" />

## App container

Shown when the deployment's pods run more than one container. Pick the container that is your app. From the CLI, pass `--container <name>`.

## Filters

Include or exclude traffic by rules, for example to skip health checks and metrics endpoints. A new filter excludes by default. Filters your cluster's admins set for every deployment show as "N cluster-wide filters will be applied", with a link to them. See [Global filters](/traffic-replay/connect-cluster/cluster-settings/#global-filters).

Every rule type is in [Recording filters](/running-keploy/recording-filters/).

## Static deduplication

**On by default.** Drops a request while recording when one of the same shape has already been kept, so a busy endpoint doesn't fill the suite with copies. The **Active recording** page shows how many it dropped. Once a deployment has recorded tests, you can also pick which fields decide what counts as a duplicate. See [Static deduplication](/keploy-cloud/static-deduplication/).

## Dynamic deduplication

**Off by default. For Java and Go apps.** Removes tests whose code path an already-kept test covers, during auto-replay; removed tests can't be restored. A Java app needs no change. A Go app needs a coverage build. Turning it on turns static deduplication off, and the other way round. See [Dynamic deduplication](/traffic-replay/record-traffic/dynamic-deduplication/).

## Smart test set

**Off by default.** Shown only when your organization has the feature.

Normally every recording adds its own test sets, and a pull request is checked against the test sets of the app's latest releases. With **Smart test set** on, Keploy also keeps one lasting test set for the app, the **smart test set**, which holds one copy of each distinct request across all recordings. A pull request is checked against it when the replay runs with `keploy cloud replay --replay-source smart-set`. Without that flag, the replay still uses the latest releases' test sets.

## Advanced settings

Collapsed by default, and most recordings never open it. These are the ones worth knowing:

| Setting                                                                  | Open it when                                                                                  |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| [Secret protection](/traffic-replay/record-traffic/secret-protection/)   | Your traffic carries API keys, tokens or passwords                                            |
| [Low-latency capture](#low-latency-capture)                              | Sidecar mode: a policy blocks privileged sidecars, or your app uses a path it doesn't capture |
| [Agent CPU and memory](/traffic-replay/record-traffic/agent-resources/)  | A recording pauses, or misses large responses                                                 |
| [Async egress lanes](/traffic-replay/record-traffic/async-egress-lanes/) | Your app polls or pushes on its own schedule, and replays run out of mocks                    |
| [Worker-mock rules](/traffic-replay/record-traffic/worker-mock-rules/)   | Your app makes a call once per worker at startup                                              |

All of them, with the rest, are in [Advanced settings](/traffic-replay/record-traffic/advanced-settings/).

## Low-latency capture

Under **Advanced settings**, in sidecar mode only. Keploy reads your app's traffic with eBPF instead of routing it through a proxy. Requests never pass through Keploy, and no Keploy CA is installed in your app.

**Default.** On in the Console, where it's marked **Recommended**, for a deployment with no saved settings. Off for a recording started from the CLI when nothing is saved; turn it on there with `--low-latency`.

- **In DaemonSet mode** the node agents already capture this way, so the setting isn't shown.
- **It needs** a Keploy agent memory limit of at least 288 MB (see [Agent resources](/traffic-replay/record-traffic/agent-resources/)), Kubernetes 1.29 or later on every node, and Linux 6.4 or later on arm64 nodes.
- **It doesn't capture** Rust apps that use rustls, Erlang, GnuTLS or NSS, zero-copy transfers (`sendfile`, `splice`, `io_uring`), or payloads over 16 MiB.
- **Client TLS Private Key** isn't used while it's on, because there's no proxy to present the key. A saved key is kept for when you turn it off.

Turn it off if an admission policy blocks privileged sidecars, the cluster doesn't meet the requirements, or your app relies on something in the list above.

<CLI>

```bash
keploy k8s record start --app shop.orders --confirm --low-latency=false
```

`--low-latency` (or `--low-latency=false`) also saves the choice with the deployment's settings. Leave it out to use the saved setting.

</CLI>

## Read-only recording

For production clusters that refuse to give a third-party workload write access, install the chart with `--set recording.readOnly=true`. The proxy then gets a minimal RBAC role with no create, update, patch or delete rights. This needs [DaemonSet mode](/traffic-replay/connect-cluster/capture-mode/).

Read-only recording has **no auto-replay yet**. With no write access, the proxy can't start replay pods, and the replay runner that would run them outside the cluster isn't available yet. The recorded tests are first replayed when you [run a replay](/traffic-replay/run-a-replay/) or when a pull request's [CI step](/traffic-replay/run-in-ci/) runs.

## Troubleshooting

- **"Low-latency capture needs a Keploy agent memory limit of at least 288 MB (it is N). Raise the limit, or turn it off in Advanced settings → Low-latency capture."** Raise **Keploy Agent Memory Limit** in [Advanced settings](/traffic-replay/record-traffic/agent-resources/), or turn **Low-latency capture** off.
- **The recording pauses, or misses traffic.** See the troubleshooting list in [Advanced settings](/traffic-replay/record-traffic/advanced-settings/#troubleshooting).
