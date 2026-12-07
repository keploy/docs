---
id: record
title: Record test cases
sidebar_label: Record
description: Start and stop a live recording of a Kubernetes deployment from the Keploy dashboard, send it traffic, and view the test cases and mocks it captures.
tags:
  - K8s
  - developer
  - record
keywords:
  - keploy record kubernetes
  - start recording
  - static deduplication
  - recording filters
  - smart test set
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

<div className="developer-doc" hidden />

Keploy records live traffic on your deployment's pods. Each request your app receives becomes a test case, and each outgoing call your app makes, such as a database query or an HTTP call to another service, is saved as a mock.

<AgentPrompt divider="Or do it manually">

I want to record test cases and mocks from my Kubernetes deployment's live traffic with Keploy. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: run `kubectl get pods -n keploy` and check every pod is `Running`. If Keploy isn't installed, stop and point me to https://keploy.io/docs/developer/setup.md.
2. Ask me only what you can't find out yourself, and explain each choice in one line: which deployment to record, how many pods (1 by default; requests that reach other pods aren't captured), an optional **Auto-stop after**, any filters, and static deduplication (on by default) or dynamic deduplication (Java and Go only, and not with static). The defaults suit a first recording.
3. Starting a recording restarts the pods I record, so confirm with me that a restart is fine now. Starting it is a click: ask me to open **Clusters**, my cluster, the **Deployments** tab, then **Record**, work through **Pods**, **Record config** and **Auto replay** with my choices, and click **Start Recording**. Wait until I say the **Active recording** page is open, and ask me for the pod names under **Record pod status**.
4. Send traffic: if my app has a URL you can reach, call it, or run my test suite against it. If not, run `kubectl port-forward -n NAMESPACE pod/RECORDED_POD 8080:CONTAINER_PORT` to a recorded pod (never `svc/...`) and send requests with `curl http://localhost:8080/ENDPOINT`. If only a jump host reaches the app, use `ssh -N -L 8080:APP_ADDRESS:PORT USER@JUMP_HOST`. Cover the endpoints and edge cases I want tests for.
5. Check it worked: ask me to confirm the **Active recording** page's test case and mock counts went up. With static deduplication, each distinct request shape becomes one test case, so repeats don't add tests.
6. When I'm done, ask me to click **Stop recording**. Tell me a final auto-replay round runs, then walk me through reviewing the test cases on **Recordings** (**Map**, **Raw**, **Mocks** and **Noise**) and marking fields that change on every call, such as timestamps, as noise.
7. Tell me what you did and what changed, then offer the next step: see what auto-replay found (https://keploy.io/docs/developer/auto-replay.md).

Stop and ask me before you send any request to my app or open a tunnel to it. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## Start a recording

:::caution Pods restart
Starting a recording restarts the pods you record, so that they come back up with capture attached. Start a recording when a restart is acceptable.
:::

1. In the sidebar, open **Clusters** and click your cluster.
2. On the **Deployments** tab, click **Record** on the deployment you want to capture.

![Record button on a deployment row](/img/developer/record-deployments.webp)

3. **Pods**: choose the **Number of pods to record** and, optionally, **Auto-stop after**. Click **Next**.

![Pods step of the Start Recording dialog](/img/developer/record-step-pods.webp)

4. **Record config**: add filters and choose how to deduplicate. Click **Next**.

![Record config step with filters and deduplication](/img/developer/record-step-config.webp)

5. **Auto replay**: set how often Keploy replays what it captures. For details, see [Auto-replay](/docs/developer/auto-replay/). Click **Start Recording**.

![Auto replay step of the Start Recording dialog](/img/developer/record-step-auto-replay.webp)

You can also open this dialog from the **Recordings** page with the **Record** button.

When the recording starts, the **Active recording** page opens. It shows the number of test cases and mocks captured so far, each request as it is recorded, and the status of the recorded pods.

![Active recording page with captured test cases and pod status](/img/developer/record-active.webp)

## Send traffic

Keploy records the requests that reach the recorded pods. Use your app as you normally would: run your test suite or a load script, use the frontend, or call the API at its usual URL. Cover the endpoints and edge cases you want tests for. With static deduplication on, which is the default, each distinct request shape becomes one test case.

If the app isn't reachable from your machine, for example because it has no external URL, open a tunnel to it.

**With `kubectl port-forward`**, forward a local port to a recorded pod. The **Active recording** page lists the recorded pods under **Record pod status**.

```bash
kubectl port-forward -n <namespace> pod/<recorded-pod> 8080:<container-port>
curl http://localhost:8080/<endpoint>
```

**With an SSH tunnel**, when only a jump host (bastion) can reach the app, forward a local port through the jump host. `<app-address>` is an address the jump host can reach, such as the app's internal load balancer, ingress or NodePort.

```bash
ssh -N -L 8080:<app-address>:<port> <user>@<jump-host>
curl http://localhost:8080/<endpoint>
```

:::note Make sure requests reach a recorded pod
A Service spreads requests across all of a deployment's pods. When you record fewer pods than the deployment runs, only the requests that reach a recorded pod are captured. `kubectl port-forward svc/<service>` connects to a single pod, which may not be a recorded one, so forward to `pod/<recorded-pod>` instead.
:::

## Recording options

The dialog remembers the values you used last time for each deployment. The defaults below apply to a deployment's first recording.

| Option                   | Step          | Default   | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | ------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Number of pods to record | Pods          | 1         | How many pods to capture, up to the HPA maximum or the replica count.                                                                                                                                                                                                                                                                                                                                                                                |
| Record all pods          | Pods          | Off       | Captures every pod. Shown only when the deployment has an HPA.                                                                                                                                                                                                                                                                                                                                                                                       |
| Auto-stop after          | Pods          | Empty     | Stops the recording after this long. When empty, the cluster's maximum recording duration applies if your admin set one; otherwise the recording runs until you stop it.                                                                                                                                                                                                                                                                             |
| Add filter               | Record config | None      | Includes or excludes requests by path, host, port, method or header. See [Recording filters](/docs/running-keploy/recording-filters/).                                                                                                                                                                                                                                                                                                               |
| Static deduplication     | Record config | On        | Skips a request when one with the same method, path, header names, status and body structure was already captured. If you saved custom dedup fields on the **Schema** page, it stays on. See [Static Deduplication](/docs/keploy-cloud/static-deduplication/).                                                                                                                                                                                       |
| Dynamic deduplication    | Record config | Off       | Java and Go apps. During auto-replay, removes a test case when the code it runs is already covered by one that is kept. Removed test cases can't be restored. Java apps need no change. Go apps need a special build, see [Dynamic Deduplication](/docs/keploy-cloud/deduplication/#on-kubernetes). Can't be combined with static deduplication. For Java apps, it also enables [code coverage](/docs/developer/coverage/#check-code-coverage-java). |
| Smart test set           | Record config | On        | Adds the recorded flows, deduplicated, to the app's smart test set, which is used for regression testing. Shown only when **Enable Smart Tests** is turned on for your organization in **Settings**.                                                                                                                                                                                                                                                 |
| Advanced settings        | Record config | Collapsed | Agent memory and CPU, Low Latency Mode (sidecar clusters only), and the containers to capture.                                                                                                                                                                                                                                                                                                                                                       |

:::note Capture mode is set per cluster
Whether a cluster records with a sidecar or with the DaemonSet is decided when you connect the cluster, not in this dialog. See [Choose a capture mode](/docs/developer/setup/#choose-a-capture-mode).
:::

## Stop the recording

Click **Stop recording** on the **Active recording** page. Alternatively, on the deployment row, click the **Recording** status and then **Stop Recording**.

If anything was captured since the last auto-replay round, Keploy runs a final round after the recording stops. Stopping from the **Active recording** page takes you to that replay, or to the **Recordings** page when there is nothing to replay.

## View what you recorded

1. Open **Recordings**, with your app selected in the app selector in the header.
2. In the left panel, expand a release and a test set, then click a test case.
3. Review the test case:
   - The **Map** view shows the request, your app, and each outgoing call that Keploy mocked.
   - **Raw** shows the full request and response.
   - The **Mocks** tab lists the outgoing calls, and the **Noise** tab lists the fields Keploy ignores.

![A recorded test case with its map, mocks and noise](/img/developer/recordings-test-case.webp)

If a test case has fields that change on every call, such as a timestamp, mark them as noise. To change a test case or its mocks, see [Edit test cases and mocks](/docs/developer/edit-test-data/).

## Troubleshoot recording

| Message                                                                    | What to do                                                                     |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| You don't have permission to start recording on this cluster               | Ask your admin for record permission on the cluster or the app.                |
| A recording is already in progress for this deployment…                    | It was started from another tab, from the CLI or by a teammate. Stop it first. |
| Requested duration exceeds the cluster limit of …                          | Set **Auto-stop after** within the limit your admin set.                       |
| …has zero replicas; scale it up before starting recording                  | Scale the deployment to at least one replica.                                  |
| Recording started, but no pods came up with the keploy sidecar within 60s… | Check the pod's events with `kubectl describe pod`.                            |

## Related

- [Set up](/docs/developer/setup/): connect your cluster and install the CLI.
- [Kubernetes Proxy REST API](/docs/running-keploy/k8s-proxy-api/): start and stop recordings from a script.
