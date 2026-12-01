---
id: quickstart
title: Quickstart
description: Connect a Kubernetes cluster to Keploy, record a service's live traffic as tests with mocks, and replay them against a build — in about 15 minutes.
keywords:
  - keploy quickstart
  - kubernetes
  - k8s-proxy
  - record traffic
  - cloud replay
interface_switch: true
---

This guide connects a Kubernetes cluster to Keploy, records one service's live traffic, and replays the recorded tests against a build. Use a cluster that already serves traffic, such as staging. For a local trial, a [kind](https://kind.sigs.k8s.io/) cluster with a sample app works too.

<CLI>

**You need:** `kubectl` pointed at the cluster, `helm` 3, and Docker on the machine where you replay.

:::tip Hand it to your coding agent
`keploy k8s setup` walks through every step below and prints the next command each time, so a coding agent (Claude Code, Cursor, Codex) can run it for you. Ask your agent: _"Install Keploy and run `keploy k8s setup`."_
:::

</CLI>

<Console>

**You need:** a Keploy account, and `kubectl` and `helm` 3 pointed at the cluster to run the install command the Console gives you. Recording and replay then run in the cluster, so you don't need the Keploy CLI.

</Console>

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

The command prints a page and a code. Open the page on any device, enter the code and approve. Then collect the session:

```bash
keploy k8s login --finish
```

</CLI>

<Console>

Open the Keploy Console at [app.keploy.io](https://app.keploy.io) and sign in, or create an account. See [Plans and sign-up](/integration-testing/plans/).

</Console>

### Connect your cluster

<CLI>

```bash
keploy k8s connect
```

The CLI asks which kube context to use, installs k8s-proxy with Helm, and waits for its first heartbeat (up to 5 minutes). Useful flags:

- `--name <cluster>` names the cluster in Keploy. By default the name comes from the kube context.
- `--mode sidecar` captures through an agent next to each app instead of the default node agent. Use it when the cluster doesn't allow the privileged DaemonSet.
- `--namespace <ns>` installs into one namespace you manage, with no cluster-wide rights. Keploy then records only that namespace's services.
- `--allow-production` is required when the context's name looks like production.

</CLI>

<Console>

1. In the Keploy Console, open **Clusters** and click **Connect New Cluster**.

<Screenshot src="/img/integration-testing/console/clusters.webp" alt="The Clusters page in the Keploy Console, with one connected cluster and the Connect New Cluster button" />

2. The dialog shows the Helm command for the new cluster. By default the cluster reaches Keploy over an outbound tunnel, so it needs no inbound route. Open **Advanced settings** to name the cluster, choose SaaS or self-hosted (Enterprise plan), turn on DaemonSet mode, or use an ingress URL instead of the tunnel.
3. Click **Connect to Cluster**. The Console registers the cluster and copies the command, access key included. Run it with `kubectl` pointed at the cluster.

<Screenshot src="/img/integration-testing/console/connect-cluster.webp" alt="The Connect New Cluster dialog: the agent prompt, the Helm install command with the access key hidden, Advanced settings, and the Connect to Cluster button" width="600" />

4. The Console opens the cluster's page, which shows **Setup pending** until the proxy's first heartbeat arrives and then **Active**. The page checks for a couple of minutes; after that, reload it.

</Console>

### Pick a service

<CLI>

Check the connection, then list what Keploy can record:

```bash
keploy k8s status
keploy k8s apps
```

`keploy k8s apps` lists the deployments as `<namespace>.<deployment>`. The rest of this guide uses `shop.orders`, the `orders` deployment in the `shop` namespace.

</CLI>

<Console>

The cluster's **Deployments** tab lists the deployments Keploy can record, by namespace. The rest of this guide uses the `orders` deployment in the `shop` namespace.

</Console>

### Record its traffic

<CLI>

```bash
keploy k8s record start --app shop.orders --confirm
```

Starting a recording recreates the deployment's pods once, so Keploy can attach to them. `--confirm` agrees to that. If the deployment has several containers, pick the app's with `--container <name>`.

Let real traffic flow for a while. On a staging cluster that may already be happening; on a local cluster, send a few requests yourself. Then see what has been captured:

```bash
keploy k8s record status --app shop.orders
```

</CLI>

<Console>

1. Open the cluster and, on the **Deployments** tab, click **Record** next to the deployment.

<Screenshot src="/img/integration-testing/console/cluster-deployments.webp" alt="A cluster's page in the Keploy Console, listing its deployments with Record and Replay buttons on each" />

2. Work through the three steps: **Pods** (how many replicas to record, and an optional auto-stop), **Record config** (filters and deduplication) and **Auto replay** (when the auto-replays run). The defaults suit a first recording.
3. Click **Start Recording**. The pods restart once so the agent can attach, and the Console opens the live recording, with its captured tests counting up.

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

When the recording stops, Keploy **auto-replays** the captured tests in the cluster. It marks fields that change on every call as noise, and sets aside tests that don't replay cleanly. The result shows up in the Console, under the deployment's **Auto-Replay History**, and in `keploy k8s status --app shop.orders` on the CLI.

<Screenshot src="/img/integration-testing/console/auto-replay-history.webp" alt="Auto-Replay History for a deployment, listing each recording with its captured tests and how many passed and failed" />

### Replay the tests against a build

<CLI>

Replay the app's tests on your machine. Keploy downloads the tests and mocks, starts the app from its image, and serves every dependency call from the mocks. The sign-in from `keploy k8s login` is enough here; CI uses an API key instead.

```bash
keploy cloud replay --app shop.orders
```

Pass `--image <image:tag>` to test a build other than the one the deployment runs, such as the image your pull request builds. If an app with the same name runs on more than one connected cluster, add `--cluster <cluster-name>`.

</CLI>

<Console>

Click **Replay** next to the deployment. Pick the test sets, then the build and settings, and Keploy runs the replay in your cluster.

<Screenshot src="/img/integration-testing/console/replay-select.webp" alt="The Run Replay dialog, listing the deployment's replayable test sets by release, each with its test count" width="680" />

</Console>

</Steps>

## Next steps

You now have a recorded suite and a first replay. Next, put it in front of every pull request:

<CardGrid>
  <Card title="Run on every pull request" href="/integration-testing/run-in-ci/">
    Add one replay step to GitHub Actions, GitLab CI or Jenkins.
  </Card>
  <Card title="Review test changes" href="/integration-testing/review-test-changes/">
    When a pull request's check fails: fix the regression, or accept the intended change and get it reviewed.
  </Card>
  <Card title="Keep tests current" href="/integration-testing/keep-tests-current/">
    Record new releases and keep the suite in step with your service.
  </Card>
  <Card title="Use with coding agents" href="/integration-testing/coding-agents/">
    Let Claude Code, Cursor or Codex run the loop for you.
  </Card>
</CardGrid>

Taking it to production? See [Connect a cluster](/integration-testing/connect-a-cluster/) for the DaemonSet or sidecar capture modes, and for self-hosted storage on the Enterprise plan.
