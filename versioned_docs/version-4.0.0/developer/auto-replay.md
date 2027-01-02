---
id: auto-replay
title: Auto-replay
sidebar_label: Auto-replay
description: How Keploy replays newly recorded test sets at a fixed interval while a recording runs, what each auto-replay setting does, and where to view the results.
tags:
  - K8s
  - developer
  - auto-replay
keywords:
  - keploy auto replay
  - auto replay interval
  - mock noise detection
  - auto-replay history
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

<div className="developer-doc" hidden />

While a recording runs, Keploy replays newly captured test sets at a fixed interval, so failures show up without a separate run. Auto-replay is part of every recording. You configure it on the **Auto replay** step of the **Start Recording** dialog.

## Configure auto-replay

1. Start a recording as described in [Record test cases](/docs/developer/record/).
2. On the **Auto replay** step, set **Auto replay interval (minutes)**. The default is 5.
3. Change any other [settings](#auto-replay-settings) you need, then click **Start Recording**.

![Auto replay step of the Start Recording dialog](/img/developer/record-step-auto-replay.webp)

The settings stay fixed while the recording runs. To change them, stop the recording and start a new one; the dialog fills in your previous values. To see the settings of a running recording, click **View configuration** on the **Active recording** page.

## How rounds run

- The first round starts one interval after the recording starts. Each later round starts one interval after the previous round finishes.
- A round runs only when something new was captured. Otherwise, Keploy skips it and waits for the next interval.
- A round replays the new test cases in two passes. Pass 1 learns noise, rejects any test whose app makes an outgoing call that was never recorded anywhere (for reads and writes alike, even when the response still matches), and filters the test cases that fail for another reason; Pass 2 checks the rest, and its result is the one you see. See [How auto-replay works](/docs/traffic-replay/auto-replay/how-it-works/).
- When you stop the recording, Keploy runs a final round if anything was captured since the last round.

## Auto-replay settings

| Setting                        | Default                 | What it does                                                                                                                                                                                                                                                            |
| ------------------------------ | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auto replay interval (minutes) | 5                       | Time between the end of one round and the start of the next. It must be at least the initial delay plus 5 seconds for each recorded pod; a shorter interval is rejected.                                                                                                |
| Initial delay (seconds)        | 10                      | How long Keploy waits for your app to start in each replay pod before sending tests. If the app is still not accepting connections, Keploy waits longer.                                                                                                                |
| Mock noise detection           | Built in (on in Pass 1) | Learns which request-body fields of your app's recorded outgoing calls change between recording and replay, and saves them as noise on the matching mocks. Calls never recorded anywhere are never learned as noise. See [Mock noise detection](#mock-noise-detection). |
| Freeze time                    | On                      | Replays with the clock set to the recording time, so that tokens and timestamps still match. See [Time freezing](/docs/traffic-replay/auto-replay/time-freezing/).                                                                                                      |
| Replay image (optional)        | The deployment's image  | Container image for the replay pod.                                                                                                                                                                                                                                     |
| Environment variables          | None                    | Extra environment variables for your app during replay.                                                                                                                                                                                                                 |
| Noise options                  | None                    | Response fields to ignore when comparing, for all test sets or per test set, in the same format as a manual replay's [Advanced options](/docs/developer/manual-replay/#ignore-fields-in-a-run).                                                                         |
| API timeout (seconds)          | 10                      | Timeout for each test request.                                                                                                                                                                                                                                          |

**Freeze time**, the replay image, environment variables, noise options and the API timeout are under **Advanced settings** on the **Auto replay** step.

## Noise in auto-replay

**Noise** is a field whose value changes on every run, such as a timestamp, a request ID or a token. Keploy ignores noise when it compares results.

Auto-replay learns response noise by itself. In a test case's first auto-replay round, response fields whose values differ are saved as noise on that test case. If it then passes a second replay with that noise, it counts as **Replayable**, and the Console marks it **✨ Detected & fixed N noisy fields**. A changed status code, or a field added or removed, counts as a real change. After that first round, a new difference counts as a failure. See [Noise](/docs/traffic-replay/auto-replay/how-it-works/#noise).

### Mock noise detection

**Mock noise detection** does the same for your app's recorded outgoing calls, and it is built into Pass 1 by default. In Pass 1, Keploy compares each outgoing call with its recorded mock and saves changing values as noise on that mock, while still checking each field's type.

A call that was **never recorded anywhere** is never learned as noise: Pass 1 rejects the test, and normal replay fails the test as a new call — for reads and writes alike, even when the response still matches. The app's own unrecorded background calls outside tests are refused and counted without failing a test. On older recordings created before this release that have not gone through two-pass auto-replay yet, an unrecorded **read** is shown as a **warning** asking you to run auto-replay once (when the response still matches and all of the test's own recorded calls were made); unrecorded writes, changed calls, and wrong responses still fail right away.

In manual replays, exact matching already rejects any candidate mock whose outgoing request drifted on a field outside its learned or user-configured noise ([Strict mock noise](/docs/developer/manual-replay/#strict-mock-noise) is kept off by default for compatibility).

## View the results

**During the recording**, **Auto-replay rounds** on the **Active recording** page lists each round, with how many of its test cases are replayable and unreplayable. Click **View running auto-replay** to watch the one that's running.

**After the recording**, open the **⋮** menu on the deployment row and choose **Auto-Replay History**.

![Deployment row menu with Auto-Replay History](/img/developer/autoreplay-row-menu.webp)

The page lists each recording session with a bar of its replayable and unreplayable test cases. Expand a session to see more detail.

![Auto-Replay History page listing recording sessions and their results](/img/developer/autoreplay-history.webp)

A test case marked **✨ Detected & fixed N noisy fields** differed only in fields that Keploy saved as noise on it, so it counts as replayable. What each result means is in [Read results](/docs/traffic-replay/auto-replay/results/).

Auto-replay results don't appear on the **Reports** page. To get a **Test Report**, for example to delete a failing test case, run a [manual replay](/docs/developer/manual-replay/).

## Troubleshoot auto-replay

| Problem                                               | What to do                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------ |
| Auto replay interval too short: needs at least N min… | Raise the interval, lower the initial delay, or record fewer pods. |
| Replay pod can't start, or Replay pod is failing      | Check the replay image name and tag, and the pod's events.         |
| The first test set fails with connection errors       | Your app needs longer to start. Raise **Initial delay (seconds)**. |

## Related

- [DaemonSet & Auto-Replay](/docs/running-keploy/k8s-proxy-daemonset-architecture/): where auto-replay can run, whether in the cluster, on a Docker runner or in a separate cluster.
- [Kubernetes Proxy REST API](/docs/running-keploy/k8s-proxy-api/): the `auto_replay_config` fields.
