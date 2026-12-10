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

<AgentPrompt divider="Or do it manually">

I want to check how Keploy's auto-replay went for my service, understand the result, and fix what stops it from replaying. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: run `keploy --version` and `keploy k8s apps`. If the Keploy CLI is missing, install it as the Kubernetes quickstart shows (https://keploy.io/docs/traffic-replay/quickstart/kubernetes.md) and tell me what you installed. If I haven't named the app, ask me which one (APP, written as `namespace.deployment`).
2. Run `keploy k8s status --app APP`. If the app has no recording yet, stop and point me to https://keploy.io/docs/traffic-replay/record-traffic.md. Otherwise explain the latest auto-replay in plain words: how many tests passed, failed and were noisy, and how many are replayable (they check pull requests) or unreplayable (left out).
3. If a recording is still running, tell me when the next round comes: one interval (5 minutes by default) after the previous round ends, and one more round when the recording stops.
4. If rounds fail or tests are unreplayable, look at the replay pods with `kubectl get pods -n keploy` (named after the deployment, such as `orders-rpl-212fb4`). If they can't pull the app's image, explain the two fixes in one line each and ask me which fits: `autoReplay.namespace` (the image is pulled with the app's ServiceAccount cloud identity: ECR, GCR, Artifact Registry or ACR) or `autoReplay.imagePullSecrets` (a private registry).
5. Run `keploy k8s values`, show me the exact command it prints for that value, and run it once I agree.
6. If tests fail only on dates or expiring tokens, explain time freezing (https://keploy.io/docs/traffic-replay/auto-replay/time-freezing.md). The initial delay, interval, mock noise detection and other settings are set in the Keploy Console's **Start Recording** dialog: tell me which to change and why, and I'll set them.
7. Check it worked: after the next round, `keploy k8s status --app APP` shows the tests replayable, such as `10 replayable, 0 unreplayable. Latest auto-replay: 10 passed, 0 failed, 0 noisy of 10.`
8. Tell me what you did and what changed, then offer the next step: run the stable tests on every pull request (https://keploy.io/docs/traffic-replay/run-in-ci.md).

Stop and ask me before you change my k8s-proxy Helm values or start a new recording. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## When it runs

<AutoReplayTimeline />

- **During a recording,** in rounds. The first round starts one [interval](/traffic-replay/auto-replay/interval/) (5 minutes by default) after the recording captures its first tests. The next round starts one interval after the previous round ends. At the start of every round, the replay waits the [initial delay](/traffic-replay/auto-replay/initial-delay/) (10 seconds by default) for your app to start, then sends the first test.
- **When a recording stops,** once more, over the tests no round has replayed yet.

Each test set of a round runs in its own replay pod, named after the deployment (such as `orders-rpl-212fb4`), in the `keploy` namespace. During two-pass curation, when the app container mounts no writable pod-lifetime volume (`emptyDir`, PVC/hostPath stand-ins, or generic ephemeral volumes), Keploy restarts only the app container inside that pod between Pass 1 and Pass 2 (`RESTARTS >= 1` is expected on the replay pod; apps with writable pod-lifetime volumes or older agents fall back automatically to a fresh cold pod). See [Where it runs](#where-it-runs).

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
