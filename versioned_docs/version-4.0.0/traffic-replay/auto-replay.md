---
id: auto-replay
title: Auto-replay
sidebar_label: Auto-replay
pagination_label: Auto-replay
description: "How Keploy re-runs new recordings inside your cluster to sort stable tests from noise, and every auto-replay setting: initial delay, interval, mock noise detection and advanced settings."
keywords:
  - auto replay
  - noise detection
  - kubernetes
  - keploy
interface_switch: true
---

Auto-replay is the replay Keploy runs **inside your cluster**, against the same build a recording came from. If a test fails against the very build that produced it, that isn't a regression: something in the response changes on every call, such as a timestamp. Auto-replay finds those cases, so pull requests are only checked against tests that are stable.

## When it runs

<AutoReplayTimeline />

- **During a recording,** in rounds. The first round starts one [interval](/traffic-replay/auto-replay/interval/) (5 minutes by default) after the recording captures its first tests. The next round starts one interval after the previous round ends. At the start of every round, the replay waits the [initial delay](/traffic-replay/auto-replay/initial-delay/) (10 seconds by default) for your app to start, then sends the first test.
- **When a recording stops,** once more, over the tests no round has replayed yet.

Each round runs in its own pod, named after the deployment (such as `orders-rpl-212fb4`), in the `keploy` namespace. See [Where it runs](#where-it-runs).

## What it does

1. **Replays each new test** with its mocks, against the recorded build.
2. **Learns noise.** Fields that differ between the recording and the replay, such as timestamps, generated IDs and tokens, are marked as noise, so later comparisons ignore them. Common per-request headers (`Date`, `X-Request-Id`, trace IDs) are noise by default.
3. **Sorts each test:** **Replayable**, **Noisy** (its noise is now marked), or **Unreplayable** (Keploy couldn't replay it, for example no mock matched a call). Replayable and Noisy tests check pull requests. Unreplayable tests are left out. See [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/).
4. **Prunes mocks** that no test used.

## Its settings

You set them in the **Auto replay** step of **Start Recording**. The Console saves them with the deployment.

<Screenshot src="/img/traffic-replay/console/record-auto-replay.webp" alt="The Auto replay step of Start Recording: initial delay, auto replay interval, mock noise detection and advanced settings" width="560" />

| Setting                                                    | Default                | Page                                                                      |
| ---------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------- |
| **Initial delay** (seconds)                                | 10 (the field shows 0) | [Initial delay](/traffic-replay/auto-replay/initial-delay/)               |
| **Auto replay interval** (minutes)                         | 5                      | [Interval](/traffic-replay/auto-replay/interval/)                         |
| **Mock noise detection**                                   | Off                    | [Mock noise detection](/traffic-replay/auto-replay/mock-noise-detection/) |
| **Freeze time**                                            | On                     | [Time freezing](/traffic-replay/auto-replay/time-freezing/)               |
| **API timeout** (seconds)                                  | 10                     | [API timeout](/traffic-replay/auto-replay/api-timeout/)                   |
| **CPU and memory**                                         | Same as the recording  | [CPU and memory](/traffic-replay/auto-replay/cpu-and-memory/)             |
| Mongo password, replay image, environment variables, noise | See the page           | [Advanced settings](/traffic-replay/auto-replay/advanced-settings/)       |

## See the results

<CLI>

```bash
keploy k8s status --app shop.orders
```

```output
summary:  shop/orders has 1 recorded test set(s). 10 replayable, 0 unreplayable. Latest auto-replay: 10 passed, 0 failed, 0 noisy of 10.
```

</CLI>

<Console>

The deployment's **⋮** menu, then **Auto-Replay History**:

<Screenshot src="/img/traffic-replay/console/auto-replay-history.webp" alt="Auto-Replay History for shop/orders: a recording expanded to its Auto Replay Run #1, with 10 of 10 tests replayable" />

</Console>

[Results in detail](/traffic-replay/auto-replay/results/)

## Where it runs

Replay pods run in the namespace k8s-proxy is installed into (`keploy`), not in the app's namespace. That way a replay never inherits the app namespace's quotas, NetworkPolicies or PodSecurity level.

Two Helm values change this:

| Value                         | Use it when                                                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `autoReplay.namespace`        | The app's images are pulled with its ServiceAccount's cloud identity (ECR, GCR, Artifact Registry, ACR), which doesn't travel to another namespace. Set it to the app's namespace. |
| `autoReplay.imagePullSecrets` | The app's image is in a private registry. By default, the app's own `imagePullSecrets` are copied next to the replay pod.                                                          |

Change them with the command `keploy k8s values` prints for each. See [Manage a cluster](/traffic-replay/connect-cluster/manage-cluster/).

**The replay pod can't pull the app's image?** That's one of the two cases above.

To replay in a different cluster from the one you record in, see [Replay environments](/running-keploy/k8s-proxy-daemonset-architecture/).

## Related

- [Time freezing](/traffic-replay/auto-replay/time-freezing/): replaying with the clock set to when each test was recorded.
