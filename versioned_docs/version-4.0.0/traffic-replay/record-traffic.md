---
id: record-traffic
title: Record traffic
sidebar_label: Record traffic
pagination_label: Record traffic
description: "Record a Kubernetes deployment's live traffic as Keploy tests and mocks: choose the service, set the pods and settings, start, watch and stop the recording."
keywords:
  - record traffic
  - keploy k8s record
  - kubernetes
  - start recording
interface_switch: true
---

A recording captures the requests one deployment receives, and the calls it makes to its dependencies while serving them, until you stop it. Each request becomes a **test**; each dependency call becomes a **mock**. Record where traffic is representative, such as staging.

<AgentPrompt divider="Or do it manually">

I want to record one Kubernetes service's live traffic with Keploy as tests and mocks. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: `keploy --version` and `keploy k8s status`. If the Keploy CLI is missing, install it as the Kubernetes quickstart shows (https://keploy.io/docs/traffic-replay/quickstart/kubernetes.md) and tell me what you installed. If no cluster is connected, stop and point me to https://keploy.io/docs/traffic-replay/connect-cluster.md. Then run `keploy k8s apps` to list what can be recorded.
2. Ask me only what you can't find out yourself, and explain each choice in one line: which app to record (APP, written as `namespace.deployment`; suggest one with steady traffic that calls a database or another service), and whether the CLI's defaults suit me. The CLI records every pod until it's stopped; to record fewer pods or set an auto-stop, I start it from the Keploy Console instead. If the pod has several containers, ask which is my app (`--container CONTAINER`).
3. Run `keploy k8s record start --app APP --confirm` and check it prints `Recording is LIVE for ...`.
4. Ask me whether real traffic is already flowing. If not, ask which endpoints to call, then run `kubectl port-forward -n NAMESPACE svc/SERVICE LOCAL_PORT:SERVICE_PORT` and send requests with `curl http://localhost:LOCAL_PORT/ENDPOINT`.
5. Run `keploy k8s record status --app APP` and show me how many test cases and mocks it has captured. If the counters stay at 0, use the page's Troubleshooting table.
6. When I say so, run `keploy k8s record stop --app APP`. If it fails with `tunnel_not_connected`, wait a few seconds and stop again.
7. Check it worked: the stop summary shows the test cases captured and how many are replayable and unreplayable, and prints a `keploy cloud replay` command on its `run:` line. Explain what replayable, noisy and unreplayable mean, one line each.
8. Tell me what you did and what changed, then offer the next step: run the tests on every pull request (https://keploy.io/docs/traffic-replay/run-in-ci.md), or replay them now with the `keploy cloud replay` command the summary printed.

Stop and ask me before you start or stop a recording (starting restarts every pod of the deployment once, and in sidecar mode stopping restarts them again) and before you send any request to my app. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## Before you start

- A [connected cluster](/traffic-replay/connect-cluster/).
- A deployment in it that gets traffic, or that you can send requests to.
- Room for one restart: starting a recording recreates the deployment's pods once.

## Record a service

<Steps>

### Choose the service

Keploy records one **deployment** at a time. Each one you record becomes an **app** in Keploy, named `<namespace>.<deployment>`, such as `shop.orders`.

<CLI>

```bash
keploy k8s apps               # every namespace
keploy k8s apps -n shop       # one namespace
```

```output
summary:  2 deployment(s) in "kind-keploy": shop.mongodb (1/1 ready), shop.orders (1/1 ready).
```

It skips system namespaces such as `kube-system` and `keploy`, and prints the `record start` command for each app.

</CLI>

<Console>

Open **Clusters**, then your cluster. On the **Deployments** tab, click **Record** next to the deployment.

</Console>

Start with a service that gets steady traffic and has real dependencies, such as a database or another service. Those calls become the mocks.

### Set the pods and auto-stop

<CLI>

The CLI has no flags for these. It records **every pod** of the deployment, including pods an autoscaler adds later, until you stop it. So every replica restarts when the recording starts. The Console records 1 pod by default. To record fewer pods, or to set an auto-stop, start the recording from the Console.

</CLI>

<Console>

The **Pods** step of **Start Recording**:

<Screenshot src="/img/traffic-replay/console/record-pods.webp" alt="The Pods step of Start Recording: Number of pods to record, Current replicas, and Auto-stop after" width="520" />

| Setting                      | Default | What it does                                                                                                                                                                          |
| ---------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Number of pods to record** | 1       | How many replicas get Keploy's agent. One pod sees its share of the traffic, which is enough for most recordings.                                                                     |
| **Record all pods**          | Off     | Shown for autoscaled deployments. Records every current and future pod, up to the autoscaler's maximum.                                                                               |
| **Auto-stop after**          | Blank   | Stops the recording after a set time. Blank records until you stop it, or until the cluster's [time limit](/traffic-replay/connect-cluster/cluster-settings/#max-recording-duration). |

</Console>

### Check the settings

<CLI>

A CLI recording starts from the record settings saved with the deployment, the ones last set in the Console. When nothing is saved, it turns static deduplication on and leaves everything else at its default. Two flags cover the rest:

- `--container <name>` picks your app's container in a pod with several. In DaemonSet mode Keploy won't guess.
- `--low-latency` turns on [low-latency capture](/traffic-replay/record-traffic/record-config/#low-latency-capture), in sidecar mode.

</CLI>

<Console>

Two more steps. The defaults suit a first recording.

- **Record config**: filters, deduplication, secret protection and the Keploy agent's resources. If the pod has several containers, pick your app's here. See [Record config](/traffic-replay/record-traffic/record-config/).

  <Screenshot src="/img/traffic-replay/console/record-config.webp" alt="The Record config step: Low Latency Mode on, Filters, Static deduplication on, and Dynamic deduplication" width="520" />

- **Auto replay**: how often Keploy replays the new tests while you record. See [Auto-replay](/traffic-replay/auto-replay/).

  <Screenshot src="/img/traffic-replay/console/record-auto-replay.webp" alt="The Auto replay step of Start Recording: Initial delay, Auto replay interval of 5 minutes, Mock noise detection and Advanced settings" width="520" />

</Console>

### Start the recording

<CLI>

```bash
keploy k8s record start --app shop.orders --confirm
```

```output
summary:  Recording is LIVE for shop/orders (session shop-orders, daemonset mode).
```

`--confirm` agrees to the pod restart. Without it, the command only asks. It returns once the recording is live, usually within half a minute.

</CLI>

<Console>

Click **Start Recording**. The button shows **Waiting for pods…** while the pods restart, for up to 60 seconds. Then the **Active recording** page opens.

</Console>

### Send traffic and watch

A recording only captures what the deployment serves while it runs. On staging, real traffic may already be flowing. On a test cluster, send requests yourself:

```bash
kubectl port-forward -n shop svc/orders 8080:8080
curl http://localhost:8080/ENDPOINT
```

Replace `ENDPOINT` with a path your app serves.

<CLI>

```bash
keploy k8s record status --app shop.orders
```

```output
summary:  Recording shop/orders: running, 10 test case(s) and 14 mock(s) captured, 1 pod(s) recording, running 29s.
```

</CLI>

<Console>

The **Active recording** page counts tests and mocks as they arrive:

<Screenshot src="/img/traffic-replay/console/active-recording.webp" alt="The Active recording page: 1/1 pods capturing, 10 test cases recorded and 14 mocks, the recorded requests, Auto-replay rounds and the mock leaderboard" />

- **Test cases recorded** lists each request with its method, path and status.
- **Mocks** can appear before any test: they're the calls the app makes while it starts.
- **Auto-replay rounds** shows each replay of the new tests, every 5 minutes by default.
- **View configuration** shows the settings the recording runs with.

Until the first request arrives, the page says "Waiting for traffic to appear…" and offers a prompt for a coding agent to send the traffic for you:

<Screenshot src="/img/traffic-replay/console/active-recording-waiting.webp" alt="A new recording waiting for traffic: 0 test cases, 5 mocks from the app's startup, and the Ask your agent to record traffic prompt" />

</Console>

### Stop the recording

<CLI>

```bash
keploy k8s record stop --app shop.orders
```

```output
summary:  Recording stopped: 10 test case(s) captured for shop/orders. ... 10 replayable, 0 unreplayable. Latest auto-replay: 10 passed, 0 failed, 0 noisy of 10.
run:      keploy cloud replay --app shop.orders --cluster kind-keploy
```

</CLI>

<Console>

Click **Stop recording** on the **Active recording** page. There's no confirmation. The Console then shows the last auto-replay live, and **Replay Complete** sums up the replayable, noisy and unreplayable tests. If nothing was captured, it opens **Recordings** instead.

</Console>

</Steps>

## What happens to your pods

It depends on the cluster's [capture mode](/traffic-replay/connect-cluster/capture-mode/).

|              | DaemonSet                                             | Sidecar                                                            |
| ------------ | ----------------------------------------------------- | ------------------------------------------------------------------ |
| **On start** | Pods are recreated once, so the node agent can attach | Pods are recreated with a `keploy-agent` container, and show `2/2` |
| **On stop**  | Nothing                                               | Pods are recreated once more, without the Keploy agent             |

A single-replica service is briefly unavailable during a restart.

## After it stops

1. **One last auto-replay** runs over the tests no round has replayed yet. If every test was already replayed, the CLI says "No auto-replay started within 30s of stopping", and the latest result stands.
2. **The tests that replay cleanly become the suite** that pull requests are checked against. See [Auto-replay](/traffic-replay/auto-replay/).
3. **The app's Recordings page** groups the test sets by release (the app's image) and recording:

<Screenshot src="/img/traffic-replay/console/recordings.webp" alt="An app's Recordings page: two recordings under one release, each with its test set, and the release's totals of replayable tests, bugs and unreplayable tests" />

Each deployment's **⋮** menu on the **Deployments** tab opens its **Recordings**, **Auto-Replay History**, **Logs** and, when your organization has the feature, its [**Smart test set**](/traffic-replay/record-traffic/record-config/#smart-test-set): one lasting, deduplicated test set for the app.

<Screenshot src="/img/traffic-replay/console/deployment-menu.webp" alt="The Deployments tab with the orders deployment's menu open: Auto-Replay History, Logs, Recordings, Smart test set, Download Test Assets" />

## Record again after a release

Tests are a snapshot of how the service behaved when it was recorded. Record again when it changes **on purpose**:

- After a pull request that changed responses has merged, such as a new field or a renamed status.
- After adding endpoints, so the suite covers them.

Record exactly as the first time. You never edit a recorded test by hand: the new recording captures the new behaviour as fresh tests, grouped under the new release. The Console starts from the deployment's saved settings. See [Keep tests current](/traffic-replay/keep-tests-current/).

## Troubleshooting

| What you see                                         | Fix                                                                                                                                                                              |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The deployment isn't listed                          | If k8s-proxy was installed with `--namespace`, Keploy sees only that namespace. Otherwise, [check the connection](/traffic-replay/connect-cluster/#check-the-connection).        |
| `record start` doesn't start                         | Add `--confirm`. Without it, nothing restarts.                                                                                                                                   |
| "no pods came up with the keploy sidecar within 60s" | The pods are slow to restart. Check them with `kubectl get pods -n <namespace>`, and look for image pulls or failing readiness probes.                                           |
| The counters stay at 0                               | The pods aren't getting traffic, or a [filter](/running-keploy/recording-filters/) excludes it. See also [Fix "could not record an app's bytes"](/running-keploy/capture-loss/). |
| "Exceeds the cluster limit of X"                     | **Auto-stop after** is above the cluster's recording time limit. Lower it.                                                                                                       |
| The pods slider stops at 1                           | The deployment runs one replica. Scale it up to record more pods.                                                                                                                |
| "Failed to stop recording … (tunnel_not_connected)"  | The proxy's tunnel was reconnecting. Wait a few seconds and stop again.                                                                                                          |

## Next

- [Run on every pull request](/traffic-replay/run-in-ci/): replay the suite against each change.
- [Replay against a build](/traffic-replay/quickstart/kubernetes/#replay-the-tests-against-a-build) on your machine with `keploy cloud replay`.
- `keploy k8s status --app shop.orders` shows where the service stands at any time.
