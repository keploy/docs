---
id: auto-replay
title: Auto-replay
sidebar_label: Auto-replay
pagination_label: Auto-replay
description: "How Keploy re-runs new recordings inside your cluster, in two passes, to keep only the tests that replay cleanly, and every auto-replay setting: initial delay, interval, mock noise detection and advanced settings."
keywords:
  - auto replay
  - noise detection
  - kubernetes
  - keploy
interface_switch: true
---

Auto-replay is the replay Keploy runs **inside your cluster**, against the same build a recording came from. If a test fails against the very build that produced it, that's usually not a regression: something in the response changes on every call, such as a timestamp, or depends on an earlier request. Auto-replay finds those cases, so pull requests are only checked against tests that are stable.

<AgentPrompt divider="Or do it manually">

I want to check how Keploy's auto-replay went for my service, understand the result, and fix what stops it from replaying. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: run `keploy --version` and `keploy k8s apps`. If the Keploy CLI is missing, install it as the Kubernetes quickstart shows (https://keploy.io/docs/traffic-replay/quickstart/kubernetes.md) and tell me what you installed. If I haven't named the app, ask me which one (APP, written as `namespace.deployment`).
2. Run `keploy k8s status --app APP`. If the app has no recording yet, stop and point me to https://keploy.io/docs/traffic-replay/record-traffic.md. Otherwise explain the latest auto-replay in plain words: how many tests passed and failed, how many passed with changing fields ignored, how many failed pass 1 and were filtered, and how many are replayable (they check pull requests) or unreplayable (left out).
3. If a recording is still running, tell me when the next round comes: one interval (5 minutes by default) after the previous round ends, and one more round when the recording stops.
4. If rounds fail or tests are unreplayable, explain why using https://keploy.io/docs/traffic-replay/auto-replay/how-it-works.md, and look at the replay pods with `kubectl get pods -n keploy` (named after the deployment, such as `orders-rpl-212fb4`; each test set runs in its own pod, Pass 2 normally restarts only the app container in place so `RESTARTS >= 1` is expected, and Keploy falls back to a fresh replay pod only when in-place restart isn't available or safe). If they can't pull the app's image, explain the two fixes in one line each and ask me which fits: `autoReplay.namespace` (the image is pulled with the app's ServiceAccount cloud identity: ECR, GCR, Artifact Registry or ACR) or `autoReplay.imagePullSecrets` (a private registry).
5. Run `keploy k8s values`, show me the exact command it prints for that value, and run it once I agree.
6. If tests fail only on dates or expiring tokens, explain time freezing (https://keploy.io/docs/traffic-replay/auto-replay/time-freezing.md). The initial delay, interval, mock noise detection and other settings are set in the Keploy Console's **Start Recording** dialog: tell me which to change and why, and I'll set them.
7. Check it worked: after the next round, `keploy k8s status --app APP` shows the tests replayable, such as `10 replayable, 0 unreplayable. Latest auto-replay: 10 of 10 passed, 0 failed.`
8. Tell me what you did and what changed, then offer the next step: run the stable tests on every pull request (https://keploy.io/docs/traffic-replay/run-in-ci.md).

Stop and ask me before you change my k8s-proxy Helm values or start a new recording. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## When it runs

<AutoReplayTimeline />

- **During a recording,** in rounds. The [interval](/traffic-replay/auto-replay/interval/) timer (5 minutes by default) starts with the recording. Each time it runs out, a round starts if tests were captured since the previous round; otherwise that interval is skipped. The next interval starts when a round ends.
- **When a recording stops,** once more, over the tests no round has replayed yet.

Each test set of a round runs in its own replay pod, named after the deployment (such as `orders-rpl-212fb4`), in the `keploy` namespace. On each pod, it waits the [initial delay](/traffic-replay/auto-replay/initial-delay/) (10 seconds by default) and for your app to start, then sends the first test. During two-pass curation, Keploy cleans app-owned Pass-1 pod storage in place (`/dev/shm`, `/dev/mqueue`, SysV IPC, and app-only writable `emptyDir` volumes, restoring bounded init-seeded `emptyDir` snapshots) and restarts only the app container inside that pod between Pass 1 and Pass 2 (`RESTARTS >= 1` is expected on the replay pod, while other user sidecar containers in the pod stay running; pods with shared writable volumes, non-`emptyDir` writable volumes, over-bound init-seeded volumes, or older agents fall back automatically to a fresh cold pod). See [Where it runs](#where-it-runs).

A round can run for 45 minutes by default. Change that with the Helm value `autoReplay.maxDuration` (`1m` to `24h`).

## How it works

Each new test set is replayed in **two passes**:

1. **Pass 1** replays every new test against all the mocks the set recorded. It learns **noise** (fields that change on every call, such as timestamps and generated IDs), and notes which mocks each test used. A test that fails for a reason noise can't explain is **filtered**: it isn't run again.
2. **Pass 2** replays the other tests on a **cold app**, restarting only the app container in place with clean app-owned storage (or on a fresh replay pod when in-place restart isn't available or safe), with only the mocks they used and the noise Pass 1 learned. It learns no noise from differences. Its verdict is the one you see.

That sorts each test:

- **Replayable:** it passed Pass 2. It checks pull requests.
- **Unreplayable:** it was filtered, or failed Pass 2. It's left out of pull-request runs. See [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/).

Keploy saves the replayable tests with the mocks they used, and prunes mocks that none of them used.

The rest of this section is the short version. [How auto-replay works](/traffic-replay/auto-replay/how-it-works/) has the details.

### Why two passes

Keploy learns in one replay and checks in another. Pass 1 learns the noise, and which mocks each test uses. Pass 2 is the proof: the test passes again with the learned noise, with only the mocks Keploy saves, on an app that starts cold. That's how it runs in CI. See [Why two passes](/traffic-replay/auto-replay/how-it-works/#why-two-passes).

### Which outgoing calls belong to which test

While recording, Keploy saves each outgoing call as a **mock**. It lists the mock under a test when your app made the call **between that test's request arriving and its response going out**. Calls your app makes as it starts belong to the whole set. Pass 1 then notes which mocks each test really uses.

At replay, a test is served its own mocks and the set's start-up calls, not another test's. If your app makes a call that no mock answers, or doesn't make one recorded under the test, and the response changes, the test is filtered. See [Which mocks a test gets](/traffic-replay/auto-replay/how-it-works/#which-mocks-a-test-gets), which also covers what to do about a missing mock.

### Background calls

Pollers, heartbeats and cache refreshes run on your app's own schedule, so they may run more often at replay than while recording. When an HTTP, HTTP/2 or MongoDB call of that kind finds no mock left, Keploy recognises it from the copies recorded between requests, and doesn't hold it against the test it landed in. For other protocols, mark a call that always gets the same answer as a worker mock. See [Background calls](/traffic-replay/auto-replay/how-it-works/#background-calls).

### Noise

Keploy ignores dates, request IDs and trace headers from the start. In Pass 1 it also learns the other values that changed, such as a generated ID, and Pass 2 must then pass with them ignored. A changed status code, a field added or removed, or a changed cookie or `Authorization` header counts as a real change: the test is filtered. See [Noise](/traffic-replay/auto-replay/how-it-works/#noise) for what's learned and how to change it.

### Network isolation

The Keploy agent in the replay pod answers your app's calls from the mocks. A call with no mock fails; it isn't sent to the real service. Each replay pod also gets its own NetworkPolicy, created before the pod, that blocks all outgoing traffic except DNS.

Use a network plugin that enforces NetworkPolicy, such as Calico or Cilium, so a replay can't reach your real services. See how to [confirm it's enforced](/traffic-replay/auto-replay/how-it-works/#confirm-networkpolicy-is-enforced).

### When a test doesn't make the suite

The **Recordings** page says why. [Debug a test that didn't make the suite](/traffic-replay/auto-replay/how-it-works/#debug-a-test-that-didnt-make-the-suite) explains each reason and what to do. If your app behaves differently in the replay pod, see [The replay environment](/traffic-replay/auto-replay/how-it-works/#the-replay-environment).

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
summary:  shop/orders has 1 recorded test set(s). 10 replayable, 0 unreplayable. Latest auto-replay: 10 of 10 passed, 0 failed.
```

</CLI>

<Console>

The deployment's **⋮** menu, then **Auto-Replay History**:

<Screenshot src="/img/traffic-replay/console/auto-replay-history.webp" alt="Auto-Replay History for shop/orders: a recording expanded to its Auto Replay Run #1, with 10 of 10 tests replayable" />

</Console>

[Results in detail](/traffic-replay/auto-replay/results/)

## Where it runs

Replay pods run in the namespace k8s-proxy is installed into (`keploy`), not in the app's namespace. That way a replay never inherits the app namespace's quotas, NetworkPolicies or PodSecurity level. With a namespaced install (`daemonset.namespaced=true`), they run in the app's namespace.

Wherever they run, each gets its own `<pod>-deny-egress` NetworkPolicy. See [Network isolation](#network-isolation).

Two Helm values change this:

| Value                         | Use it when                                                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `autoReplay.namespace`        | The app's images are pulled with its ServiceAccount's cloud identity (ECR, GCR, Artifact Registry, ACR), which doesn't travel to another namespace. Set it to the app's namespace. |
| `autoReplay.imagePullSecrets` | The app's image is in a private registry. By default, the app's own `imagePullSecrets` are copied next to the replay pod.                                                          |

Change them with the command `keploy k8s values` prints for each. See [Manage a cluster](/traffic-replay/connect-cluster/manage-cluster/).

**The replay pod can't pull the app's image?** That's one of the two cases above.

To replay in a different cluster from the one you record in, see [Replay environments](/running-keploy/k8s-proxy-daemonset-architecture/).

## Related

- [How auto-replay works](/traffic-replay/auto-replay/how-it-works/): the two passes, mocks, background calls, noise and isolation.
- [Noise fields](/traffic-replay/auto-replay/noise/): list noise yourself.
- [Time freezing](/traffic-replay/auto-replay/time-freezing/): replaying with the clock set to when each test was recorded.
