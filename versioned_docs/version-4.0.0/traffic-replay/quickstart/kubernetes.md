---
id: kubernetes
title: Kubernetes quickstart
sidebar_label: Kubernetes
pagination_label: Kubernetes quickstart
pagination_next: traffic-replay/run-in-ci
description: Connect a Kubernetes cluster to Keploy, record a service's live traffic as tests with mocks, and replay them against a build, in about 15 minutes.
keywords:
  - keploy quickstart
  - kubernetes
  - k8s-proxy
  - record traffic
  - cloud replay
interface_switch: true
---

This guide connects a Kubernetes cluster to Keploy, records one service's live traffic, and replays the recorded tests against a build. Use a cluster that already serves traffic, such as staging. For a local trial, a [kind](https://kind.sigs.k8s.io/) cluster with a sample app works too — or record an app directly on Linux, macOS, or Windows without Kubernetes using the [Local quickstart](/traffic-replay/quickstart/local/). New to Traffic Replay? [Learn how it works](/traffic-replay/overview/) first.

<QuickstartSummary
time="About 15 minutes"
needs={<>A Keploy account, and <code>kubectl</code> and <code>helm</code> 3.8 or later pointed at the cluster, with permission to create a namespace. From the CLI, also Docker on the machine where you replay. From the Console you don't need the Keploy CLI: recording and replay run in the cluster. Need a security review first? See <a href="/docs/traffic-replay/security/">Security and data</a>.</>}
done={<>The cluster shows <strong>Active</strong>, and a replay of the recorded tests passes. From the CLI, <code>keploy cloud replay</code> ends with a summary such as <code>Total tests: 10, Total test passed: 10, Total test failed: 0</code>.</>}
/>

<AgentPrompt>

I want to connect my Kubernetes cluster to Keploy, record one service's live traffic as tests with mocks, and replay them against a build. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: `keploy --version`, `kubectl config get-contexts`, `helm version` (I need 3.8 or later) and `docker version` (the replay runs on this machine). Install or update the Keploy CLI yourself if it's missing, with the page's install script (`https://keploy.io/install.sh`), and tell me what you installed. Then run `keploy k8s status` and skip the steps it says are done.
2. Sign me in with `keploy k8s login`: show me the page and the code, wait while I approve, then run `keploy k8s login --finish` (run it again if I approve after its 70 seconds).
3. Ask me only what you can't find out yourself, and explain each choice in one line: which kube context to connect (never pick one yourself, and confirm with me before you add `--allow-production`), the cluster's name in Keploy (`--name`), and the capture mode (the default node agent, or `--mode sidecar` if my nodes can't run it). If I have no cluster, offer `keploy k8s connect --local`, which uses a local kind cluster.
4. Run `keploy k8s connect --context KUBE_CONTEXT` with my choices, and check it ends with `Cluster "CLUSTER_NAME" is connected to Keploy`. If it stops with a command to run, such as the BPF mount on kind, show it to me, run it once I agree, then connect again.
5. Run `keploy k8s apps`, suggest a service that gets steady traffic and calls a database or another service, and ask me to pick it (APP, written as `namespace.deployment`).
6. Run `keploy k8s record start --app APP --confirm` (add `--container CONTAINER` if the pod has several). Ask me whether real traffic is flowing; if not, ask which endpoints to call and send requests through `kubectl port-forward`. Run `keploy k8s record status --app APP` until it shows test cases and mocks captured.
7. When I say so, run `keploy k8s record stop --app APP` and tell me how many tests are replayable and unreplayable in its summary.
8. Run the `keploy cloud replay --app APP --cluster CLUSTER_NAME` command the summary prints on its `run:` line, adding `--image IMAGE:TAG` if I want to test another build. Follow any next command Keploy prints.
9. Check it worked: `keploy k8s status` shows the cluster connected, and the replay ends with a summary such as `Total tests: 10, Total test passed: 10, Total test failed: 0`. If any test failed, show me which and what changed.
10. Tell me what you did and what changed, then offer the next step: run these tests on every pull request (https://keploy.io/docs/traffic-replay/run-in-ci.md).

Stop and ask me before you install anything into my cluster, start a recording (it restarts every pod of the deployment once), or send requests to my app. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

<Steps>

<CLI>

### Install the Keploy CLI

```bash
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
keploy --version
```

On Windows, see [Run Keploy natively on Windows](/installation/windows-installation/).

</CLI>

### Sign in

<CLI>

```bash
keploy k8s login
```

The command prints a page (`https://app.keploy.io/activate`) and a code such as `ABCD-EFGH`. Open the page on any device, enter the code and approve. The code expires after 15 minutes. Then collect the session:

```bash
keploy k8s login --finish
```

It waits up to 70 seconds for your approval and prints **Signed in to Keploy.** [More on signing in](/traffic-replay/connect-cluster/#sign-in).

</CLI>

<Console>

Open the Keploy Console at [app.keploy.io](https://app.keploy.io) and sign in, or create an account. See [Plans and sign-up](/traffic-replay/plans/).

</Console>

### Connect your cluster

<CLI>

```bash
keploy k8s connect
```

The CLI asks which kube context to use (or pass `--context`), installs k8s-proxy with Helm into the `keploy` namespace, and waits for its first heartbeat, for up to 5 minutes. It usually takes under a minute, and ends with:

```output
summary:  Cluster "kind-keploy" is connected to Keploy (tunnel, proxy 3.8.36).
run:      keploy k8s apps --context kind-keploy
```

Useful flags:

- `--name <cluster>` names the cluster in Keploy. By default the name comes from the kube context.
- `--mode sidecar` captures through a `keploy-agent` container added to each recorded pod instead of the default node agent. Use it when your nodes can't run the eBPF node agent or you can't run a DaemonSet. The injected container runs as root with eBPF capabilities and `hostPath` mounts (and is `privileged: true` with Low-latency capture), so the app's namespace must allow them.
- `--namespace <ns>` installs into one namespace you manage, with no cluster-wide rights. Keploy then records only that namespace's services.
- `--allow-production` is required when the context's name looks like production.

On a local kind cluster, the node agent needs the BPF filesystem, which kind doesn't mount. `connect` stops and prints the command that mounts it, such as `docker exec kind-control-plane mount -t bpf bpf /sys/fs/bpf`. Run it, then run `connect` again. See [Troubleshooting](/traffic-replay/connect-cluster/#troubleshooting) for other stops.

</CLI>

<Console>

1. In the Keploy Console, open **Clusters** and click **Connect New Cluster**.

<Screenshot src="/img/traffic-replay/console/clusters.webp" alt="The Clusters page in the Keploy Console, with one connected cluster and the Connect New Cluster button" />

2. The dialog shows the Helm command for the new cluster. By default the cluster reaches Keploy over an outbound tunnel, so it needs no inbound route. Open **Advanced settings** to name the cluster, choose SaaS or self-hosted (Enterprise plan), turn on DaemonSet mode, or use an ingress URL instead of the tunnel.
3. Click **Connect to Cluster**. The Console registers the cluster and copies the command, access key included. Run it with `kubectl` pointed at the cluster.

<Screenshot src="/img/traffic-replay/console/connect-cluster.webp" alt="The Connect New Cluster dialog: the agent prompt, the Helm install command with the access key hidden, Advanced settings, and the Connect to Cluster button" width="600" />

4. The Console opens the cluster's page. It shows **Setup pending** until k8s-proxy connects, usually within a minute, with the same command under **Finish setup**. Then it shows **Active**. The page checks by itself for the first 2 minutes; after that, click **Check now**. While it waits, the page says "Waiting for the agent to check in": here "the agent" means k8s-proxy.

</Console>

### Pick a service

<CLI>

Check the connection, then list what Keploy can record:

```bash
keploy k8s status
keploy k8s apps
```

`keploy k8s apps` lists the deployments as `<namespace>.<deployment>`, with how many pods are ready, and prints the command that records each:

```output
summary:  2 deployment(s) in "kind-keploy": shop.mongodb (1/1 ready), shop.orders (1/1 ready).
```

The rest of this guide uses `shop.orders`, the `orders` deployment in the `shop` namespace.

</CLI>

<Console>

The cluster's **Deployments** tab lists the deployments Keploy can record, by namespace. The rest of this guide uses the `orders` deployment in the `shop` namespace.

</Console>

### Record its traffic

<CLI>

```bash
keploy k8s record start --app shop.orders --confirm
```

Starting a recording recreates the deployment's pods once, so Keploy can attach to them: as many at a time as the rollout allows, so a single-replica service is briefly unavailable. `--confirm` agrees to that; without it, the command only asks. If the deployment has several containers, pick the app's with `--container <name>`.

:::warning From the CLI, every pod is recorded

`keploy k8s record start` records **every** pod of the deployment, so every replica restarts, and pods an autoscaler adds later are recorded too. Run it on staging first. To record a single pod, start the recording from the Console, where the default is 1 pod.

:::

Let real traffic flow for a while. On a staging cluster that may already be happening; on a local cluster, send a few requests yourself, for example through `kubectl port-forward -n shop svc/orders 8080:8080`. Then see what has been captured:

```bash
keploy k8s record status --app shop.orders
```

```output
summary:  Recording shop/orders: running, 10 test case(s) and 14 mock(s) captured, 1 pod(s) recording, running 29s.
```

</CLI>

<Console>

1. Open the cluster and, on the **Deployments** tab, click **Record** next to the deployment.
2. Work through the three steps: **Pods** (how many replicas to record, and an optional auto-stop), **Record config** (filters and deduplication) and **Auto replay** (when the auto-replays run). The defaults suit a first recording.
3. Click **Start Recording**. The pods restart once so the Keploy agent can attach, and the Console opens the live recording, with its captured tests counting up.

Let real traffic flow for a while. On a staging cluster that may already be happening; on a local cluster, send a few requests yourself.

</Console>

### Stop and let Keploy check the tests

<CLI>

```bash
keploy k8s record stop --app shop.orders
```

</CLI>

<Console>

Click **Stop recording** on the live recording.

</Console>

Keploy **auto-replays** the captured tests in the cluster, against the same build. The first round starts 5 minutes after the recording starts, once it has captured tests, and each later round starts 5 minutes after the previous one ends. When the recording stops, one more round replays the tests no round has reached yet. Every round first waits 10 seconds for your app to start. Auto-replay works in two passes: the first learns the fields that change on every call as noise, and the second checks each test again with that noise ignored. It marks a test it can't verify as **Unreplayable**, which leaves it out of pull-request runs. The result shows up in the Console, under the deployment's **Auto-Replay History**, and on the CLI:

```output
summary:  shop/orders has 1 recorded test set(s). 10 replayable, 0 unreplayable. Latest auto-replay: 10 of 10 passed, 0 failed.
run:      keploy cloud replay --app shop.orders --cluster kind-keploy
```

<Screenshot src="/img/traffic-replay/console/auto-replay-history.webp" alt="Auto-Replay History for a deployment, listing each recording with its captured tests and how many passed and failed" />

### Replay the tests against a build

<CLI>

Replay the app's tests on your machine. Keploy downloads the tests and mocks, starts the app from its image, and serves every dependency call from the mocks. The sign-in from `keploy k8s login` is enough here; CI uses an API key instead.

```bash
keploy cloud replay --app shop.orders
```

It ends with a summary per test set, such as `Total tests: 10, Total test passed: 10, Total test failed: 0`, and writes the tests it ran to a `keploy/` folder in the current directory.

Pass `--image <image:tag>` to test a build other than the one the deployment runs, such as the image your pull request builds. If an app with the same name runs on more than one connected cluster, add `--cluster <cluster-name>`; `keploy k8s status` prints the command with it filled in.

</CLI>

<Console>

Click **Replay** next to the deployment. Pick the test sets, then the build and settings, and Keploy runs the replay in your cluster.

<Screenshot src="/img/traffic-replay/console/replay-select.webp" alt="The Run Replay dialog, listing the deployment's replayable test sets by release, each with its test count" width="680" />

</Console>

</Steps>

## Next step

You now have a recorded suite and a first replay. Put it in front of every pull request:

<CardGrid cols={1}>
  <Card title="Run on every pull request" href="/traffic-replay/run-in-ci/">
    Add one replay step to GitHub Actions, GitLab CI or Jenkins.
  </Card>
</CardGrid>

Taking it to production? See [Connect a cluster](/traffic-replay/connect-cluster/) for the DaemonSet or sidecar capture modes, and for self-hosted storage on the Enterprise plan.
