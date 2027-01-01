---
id: connect-cluster
title: Connect a cluster
sidebar_label: Overview
pagination_label: Connect a cluster
description: "Install Keploy's k8s-proxy into a Kubernetes cluster and connect it to Keploy: the setup choices, the install from the CLI or the Console, and how to check the connection."
keywords:
  - connect kubernetes cluster
  - install k8s-proxy
  - keploy k8s connect
  - helm
interface_switch: true
---

Keploy reaches your services through **k8s-proxy**, a Helm chart you install once per cluster. It records traffic, runs auto-replay, and serves your tests to CI. Connecting a cluster means installing that chart and waiting for its first heartbeat.

<ConnectDiagram />

<AgentPrompt>

I want to connect my Kubernetes cluster to Keploy by installing k8s-proxy, and check that it reaches Keploy. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: `keploy --version`, `kubectl config get-contexts`, `helm version` (I need 3.8 or later) and `keploy k8s status` (it says whether a cluster is already connected). Install or update the Keploy CLI yourself if it's missing, with the install script from the Kubernetes quickstart (`https://keploy.io/install.sh`), and tell me what you installed. If `kubectl` or `helm` is missing, tell me: `connect` needs both.
2. Sign me in with `keploy k8s login`: show me the page and the code, wait while I approve, then run `keploy k8s login --finish`. If the code expired (after 15 minutes), run `keploy k8s login --new`.
3. Ask me only what you can't find out yourself, and explain each choice in one line: which kube context (never pick one yourself, and confirm with me before you add `--allow-production`), the cluster's name in Keploy (`--name`), where the data lives (Keploy Cloud, the default, or self-hosted on the Enterprise plan), how Keploy reaches the cluster (the Keploy tunnel, the default, or an ingress URL), and the capture mode (DaemonSet, the CLI's default, or `--mode sidecar`). If I can't get cluster-wide rights, offer `--namespace NAMESPACE`.
4. If I pick self-hosted or an ingress URL, `keploy k8s connect` can't install it. Ask me to click **Connect New Cluster** in the Keploy Console, set **Advanced settings**, click **Connect to Cluster**, and run the copied Helm command in my own terminal, since it holds the access key. Then go to step 6.
5. Otherwise run `keploy k8s connect --context KUBE_CONTEXT --name CLUSTER_NAME` with my flags, and check it ends with `Cluster "CLUSTER_NAME" is connected to Keploy`. If it stops (a cluster limit, no BPF filesystem on kind, or a timeout), show me what it said and use the page's Troubleshooting table.
6. Check it worked: `kubectl get pods -n keploy` shows the `k8s-proxy-…` pod `Running` (plus one `k8s-proxy-daemonset-…` pod per node in DaemonSet mode), and `keploy k8s status` says the cluster is connected. Follow the next command it prints.
7. Tell me what you did and what changed (the cluster's name, capture mode and proxy version), then offer the next step: record a service's traffic (https://keploy.io/docs/traffic-replay/record-traffic.md).

Stop and ask me before you install anything into my cluster, change a setting with the commands `keploy k8s values` prints, rotate the access key, or run `helm uninstall`. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## Before you start

<CLI>

- The [Keploy CLI](/traffic-replay/quickstart/kubernetes/#install-the-keploy-cli).
- `kubectl` and `helm` 3.8 or later that can reach the cluster.
- A Keploy account that may add clusters. The permission is named `cluster:mint`, because adding a cluster creates ("mints") its access key. If you don't have it, ask an organization admin.

</CLI>

<Console>

- A Keploy account that may add clusters. The permission is named `cluster:mint`, because adding a cluster creates ("mints") its access key. Without it, **Connect New Cluster** is greyed out: ask an organization admin.
- `kubectl` and `helm` 3.8 or later that can reach the cluster, with permission to create a namespace.

</Console>

The cluster itself needs outbound HTTPS to `api.keploy.io`. With the default tunnel it needs no inbound route.

## Choose your setup {#setup-choices}

Three choices shape the install. The defaults suit a first install: Keploy Cloud, the Keploy tunnel, and the capture mode your interface picks. To keep them, skip to [Connect the cluster](#connect-the-cluster).

### Where the data lives {#choose-where-the-data-lives}

<Tabs groupId="deployment">
<TabItem value="saas" label="Keploy Cloud (SaaS)" default>

The default. Tests, mocks and reports are stored in Keploy Cloud, and you use the Console at app.keploy.io. The proxy needs an access key and a cluster name, both from the Console:

```bash
helm upgrade --install k8s-proxy oci://docker.io/keploy/k8s-proxy-chart \
  --version CHART_VERSION --namespace keploy --create-namespace \
  --set keploy.accessKey=ACCESS_KEY \
  --set keploy.clusterName=CLUSTER_NAME \
  --set keploy.tunnel.enabled=true
```

Replace `CHART_VERSION` with the k8s-proxy chart version, `ACCESS_KEY` with the cluster's access key from the Keploy Console and `CLUSTER_NAME` with the cluster's name in Keploy.

- `keploy k8s connect` runs this for you, with the tunnel.
- To expose the proxy yourself instead of using the tunnel, replace the last line with `--set keploy.ingressUrl=https://keploy-proxy.example.com`. See [How Keploy reaches the cluster](#how-keploy-reaches-the-cluster).

What it means for you:

- **What you run:** only k8s-proxy, in your cluster. There's no database or storage for you to run.
- **What leaves your network:** recorded test data, meaning requests, responses and the mocks of dependency calls. Recorded traffic can carry API keys, tokens and passwords: [Secret protection](/traffic-replay/record-traffic/secret-protection/) obfuscates or encrypts them.
- **In CI:** sign in with `KEPLOY_API_KEY`, and leave `KEPLOY_K8S_PROXY_URL` unset: it's for self-hosted clusters only. See [Run on every pull request](/traffic-replay/run-in-ci/).

</TabItem>
<TabItem value="self-hosted" label="Self-hosted (Enterprise)">

**Enterprise plan.** Self-hosted is part of the [Enterprise plan](/traffic-replay/plans/#enterprise). [Talk to us](https://calendar.app.google/cXVaj6hbMUjvmrnt9) to set it up.

Your tests, mocks and reports stay in your network. The proxy stores metadata in a database you run and recordings in your object storage. The Keploy Console (in your browser) and CI talk to the proxy directly. The proxy sends the following metadata to its configured API server (`keploy.apiServerUrl`, `https://api.keploy.io` by default or your own self-hosted API server):

- Sign-in, deployment-type init, key-rotation audit events, heartbeats, and feature-flag checks.
- Always-on usage metering for recordings, replays, and resource footprints: namespace, deployment, pod and node names, test and mock counts, resource use, recorded endpoint paths (`endpointKeys`: URL paths and gRPC method names, no bodies), and recorder failure text (`failureReason`, collapsed to a closed enum on ingest).
- App directory identity (`<namespace>.<deployment>`), token authorization checks, and feature-triggered pull request author and reviewer lookups when review workflows are used.
- A daily bug summary (bug counts and unsalted hash keys of pull requests, no test data); set `bugSummary.enabled=false` in the chart to turn it off.

Debug bundles stay in your cluster unless an operator explicitly shares them. For every outbound host, port, field, and opt-out switch (including `keploy-agent` and CLI telemetry), see [What is sent to Keploy](/traffic-replay/connect-cluster/what-is-sent-to-keploy/).

What it means for you:

- **What you run:** k8s-proxy, a database for metadata (MongoDB or MySQL) and object storage for recordings (S3, GCS, Azure or MinIO).
- **How Keploy reaches it:** an ingress URL you expose. A self-hosted proxy has no tunnel.
- **How you install it:** with the Helm command from the Console, not with `keploy k8s connect`.

The full setup, with the Helm command and every value it takes, is in [Self-hosted](/traffic-replay/connect-cluster/self-hosted/).

</TabItem>
</Tabs>

|                          | Keploy Cloud                         | Self-hosted                                                                                                                                                                                                                                                                                   |
| ------------------------ | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests, mocks, reports    | In Keploy Cloud                      | In your database and object storage                                                                                                                                                                                                                                                           |
| Reaching the cluster     | Keploy tunnel or ingress URL         | Ingress URL only                                                                                                                                                                                                                                                                              |
| Install with             | `keploy k8s connect`, or the Console | The Console's Helm command                                                                                                                                                                                                                                                                    |
| What leaves your network | Recorded test data                   | Sign-in, heartbeats, always-on usage metering (including `endpointKeys` and `failureReason`), app directory identity, auth/review lookups, and a daily bug summary (unless `bugSummary.enabled=false`). See [What is sent to Keploy](/traffic-replay/connect-cluster/what-is-sent-to-keploy/) |

**Keep the access key out of your values file.** For GitOps (Argo CD, Flux), create a Secret yourself and point the chart at it with `keploy.existingSecret=<secret-name>`. The key name defaults to `access-key`; change it with `keploy.existingSecretKey`.

### How Keploy reaches the cluster {#how-keploy-reaches-the-cluster}

The Keploy Console and CI talk to your cluster through k8s-proxy.

|                | Keploy tunnel (default)                                     | Ingress URL                                                                      |
| -------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------- |
| How            | The proxy dials out to Keploy and keeps the connection open | You expose the proxy at a URL, through an Ingress, a load balancer or a NodePort |
| Inbound access | None                                                        | The URL must be reachable from the browsers and CI that use it                   |
| Helm value     | `keploy.tunnel.enabled=true`                                | `keploy.ingressUrl=https://…`                                                    |
| Pick it when   | Almost always, and for every first install                  | You run self-hosted, or you'd rather expose the proxy yourself                   |

`keploy k8s connect` always uses the tunnel. For an ingress URL, connect from the Console. More in [Tunnel or ingress URL](/traffic-replay/connect-cluster/tunnel-or-ingress/).

### How it captures traffic {#choose-a-capture-mode}

|                  | DaemonSet                                                                           | Sidecar                                                                                                                                                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| How it captures  | A node agent on each node, using eBPF                                               | An agent container injected into the app's pod                                                                                                                                                                                                                           |
| App pods restart | Once when a recording starts                                                        | When a recording starts, and again when it stops                                                                                                                                                                                                                         |
| Needs            | A privileged pod per node; Linux 5.10+ (6.4+ on arm64). App pods stay unprivileged. | A root `keploy-agent` container with eBPF capabilities and `hostPath` mounts in each recorded pod, so the app's namespace must allow them. With Low-latency capture (the Console default) it is a privileged container. The injection webhook needs cluster-wide rights. |
| Pick it when     | You can run a privileged node agent                                                 | Your nodes can't run the eBPF node agent, or you can't run a DaemonSet                                                                                                                                                                                                   |
| Default in       | `keploy k8s connect`                                                                | The Console and the Helm chart                                                                                                                                                                                                                                           |

Set it with `--mode sidecar` on `keploy k8s connect`, or **Enable DaemonSet mode** in the Console (`daemonset.enabled=true` in Helm). More in [DaemonSet vs sidecar](/traffic-replay/connect-cluster/capture-mode/).

## Connect the cluster

<Steps>

### Sign in

<CLI>

```bash
keploy k8s login
```

It prints a page and a code:

```output
summary:  Sign-in waiting for approval: https://app.keploy.io/activate (code ABCD-EFGH)
```

Open the page on any device, enter the code, and approve. Approve only a code you started yourself.

<Screenshot src="/img/traffic-replay/console/cli-activate.webp" alt="The Sign in a device page at app.keploy.io/activate, with a box for the code shown in the terminal" width="420" />

Then collect the session:

```bash
keploy k8s login --finish
```

- `--finish` waits up to 70 seconds. If you approve later, run it again.
- The code expires 15 minutes after `login`. `keploy k8s login --new` gives a fresh one.
- CI signs in with an API key instead. See [Run on every pull request](/traffic-replay/run-in-ci/).

</CLI>

<Console>

Sign in at [app.keploy.io](https://app.keploy.io) and open **Clusters**. No account yet? See [Plans and sign-up](/traffic-replay/plans/).

<Screenshot src="/img/traffic-replay/console/clusters.webp" alt="The Clusters page in the Keploy Console: each cluster with its status, Connected or Disconnected, and the Connect New Cluster button" />

</Console>

### Choose the cluster

<CLI>

k8s-proxy installs into a kube context. List yours and pick one:

```bash
kubectl config get-contexts
```

- **Production contexts.** If the context's name looks like production, the install refuses until you add `--allow-production`. Record from staging first if you can.
- **No cluster yet.** `keploy k8s connect --local` uses a local [kind](https://kind.sigs.k8s.io/) cluster, and tells you what to create first.

</CLI>

<Console>

The Console never touches your cluster. It gives you a Helm command, and the cluster is whichever one `kubectl` points at when you run it. Check first:

```bash
kubectl config current-context
```

</Console>

### Install k8s-proxy

<CLI>

```bash
keploy k8s connect --context KUBE_CONTEXT --name orders-staging
```

Replace `KUBE_CONTEXT` with the cluster's kube context, from `kubectl config get-contexts`.

It registers the cluster, installs the chart into the `keploy` namespace, and waits for the first heartbeat. That usually takes under a minute.

```output
summary:  Cluster "kind-keploy" is connected to Keploy (tunnel, proxy 3.8.36).
run:      keploy k8s apps --context kind-keploy
```

| Flag               | What it does                                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `--name <cluster>` | The cluster's name in Keploy. Without it, the name comes from the context.                                       |
| `--mode sidecar`   | Sidecar capture instead of DaemonSet. See [DaemonSet vs sidecar](/traffic-replay/connect-cluster/capture-mode/). |
| `--namespace <ns>` | Install into one namespace you manage, with no cluster-wide rights. Keploy then records only that namespace.     |
| `--timeout 10m`    | How long to wait for the first heartbeat. 5 minutes by default.                                                  |

Every flag is in the [`keploy k8s` reference](/traffic-replay/cli-keploy-k8s/#keploy-k8s-connect).

</CLI>

<Console>

1. Click **Connect New Cluster**.

   <Screenshot src="/img/traffic-replay/console/connect-cluster.webp" alt="The Connect New Cluster dialog: an agent prompt, the installation command with its access key hidden, Advanced settings, and Connect to Cluster" width="560" />

2. Open **Advanced settings** and set [your setup](#setup-choices):

   - **Cluster Name**: filled in for you, such as `<company>-1a2b`. Change it to one your team will recognise, such as `orders-staging`.
   - **How should Keploy reach this cluster?**: Keploy tunnel or Ingress URL.
   - **Deployment Type**: SaaS or Self-hosted.
   - **Enable DaemonSet mode**: off means sidecar.

   <Screenshot src="/img/traffic-replay/console/connect-advanced.webp" alt="Advanced settings in Connect New Cluster: Cluster Name, how Keploy reaches the cluster, Deployment Type and Enable DaemonSet mode" width="560" />

3. Click **Connect to Cluster**. The Console registers the cluster, copies the Helm command to your clipboard, and opens the cluster's page.
4. Run the command against the cluster. It looks like this:

   ```bash
   helm upgrade --install k8s-proxy oci://docker.io/keploy/k8s-proxy-chart --version CHART_VERSION \
     --namespace keploy --create-namespace \
     --set keploy.accessKey='ACCESS_KEY' \
     --set keploy.clusterName='CLUSTER_NAME' \
     --set selfHosted=false \
     --set keploy.tunnel.enabled=true
   ```

**The access key** is in that command. Treat it like a password: anyone with the key can run a proxy as this cluster. For GitOps, put it in a Secret and set `keploy.existingSecret=<secret-name>` instead (the key inside defaults to `access-key`).

</Console>

### Check the connection

<CLI>

```bash
kubectl get pods -n keploy
keploy k8s status
```

```output
NAME                         READY   STATUS    RESTARTS   AGE
k8s-proxy-8499f465dd-nf6d8   1/1     Running   0          30s
k8s-proxy-daemonset-8v428    1/1     Running   0          30s

summary:  Cluster "kind-keploy" is connected to Keploy (tunnel, proxy 3.8.36).
run:      keploy k8s apps --context kind-keploy
```

- `k8s-proxy-…` is the proxy. `k8s-proxy-daemonset-…` is the node agent, one per node, in DaemonSet mode only.
- `keploy k8s status` says where the cluster stands and prints the next command to run. Add `--json` for scripts and coding agents.

</CLI>

<Console>

The cluster's page shows its status next to its name:

| Status            | Means                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| **Setup pending** | The proxy hasn't signed in yet. The install command hasn't run, or the proxy can't reach Keploy. |
| **Active**        | The last heartbeat is less than 2 minutes old.                                                   |
| **Inactive**      | The last heartbeat is 2 minutes old or more.                                                     |

The first heartbeat usually arrives within a minute of the proxy's pods being ready. The page checks for 2 minutes, then stops: click **Check now** to look again. Once the cluster is **Active**, the page lists the deployments you can record, each with a **Record** and a **Replay** button.

</Console>

Your app's pods aren't touched until you start a recording.

</Steps>

## Change a setting later

```bash
keploy k8s values
```

This prints the settings you can change on the installed proxy, each with the exact command that changes it and the one that undoes it.

- **Rotate the access key:** `keploy k8s connect --rotate-key` issues a new key and restarts the proxy with it.
- **Switch the capture mode:** `keploy k8s connect --mode sidecar --confirm` (or `--mode daemonset`).
- **From the Console:** org admins see **Helm Command** on the cluster's page. It shows the command to upgrade or reconnect the proxy, and can regenerate the access key.

Upgrading, restarting and deleting a cluster are in [Manage a cluster](/traffic-replay/connect-cluster/manage-cluster/).

## Troubleshooting

<CLI>

| What you see                                        | Fix                                                                                                                                                                                                                                |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--finish` returns before you approved              | It waits 70 seconds at most. Approve the code, then run `keploy k8s login --finish` again.                                                                                                                                         |
| "this company has reached its cluster limit"        | Your plan's cluster limit is used up. [Delete a cluster](/traffic-replay/connect-cluster/manage-cluster/#delete-a-cluster) you no longer use, ask an admin to raise the limit, or see [Plans and sign-up](/traffic-replay/plans/). |
| "The kind node(s) … have no BPF filesystem mounted" | DaemonSet mode on a local kind cluster. Run the `docker exec … mount -t bpf bpf /sys/fs/bpf` command it prints, then `connect` again.                                                                                              |
| `connect` gave up waiting                           | Check the pods with `kubectl get pods -n keploy`, then run `keploy k8s status`: it says what's missing.                                                                                                                            |
| `helm` or `kubectl` not found                       | `connect` drives both. Install them, and check that `kubectl get nodes` works for the context.                                                                                                                                     |

</CLI>

<Console>

| What you see                                                  | Fix                                                                                                         |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Connect New Cluster** is greyed out                         | Your account may not add clusters (it lacks the `cluster:mint` permission). Ask an organization admin.      |
| "That install key was no longer valid."                       | The dialog stayed open too long. It makes a fresh key: click **Connect to Cluster** again.                  |
| "Keploy could not look up the latest k8s-proxy chart version" | Click **Retry**.                                                                                            |
| The browser blocked the copy                                  | The dialog stays open with a **Copy** button.                                                               |
| You connected a cluster but never ran the command             | Run it from the cluster's page, or delete the record with **Delete cluster** under **Created by mistake?**. |

</Console>

Whichever way you connect:

- **Stuck on Setup pending.** Check the command ran against the right cluster (`kubectl config current-context`) and that the proxy's pods are running.
- **Pods are running but the cluster stays disconnected.** The cluster needs outbound HTTPS to `api.keploy.io`. Check egress rules and NetworkPolicies, and read `kubectl logs -n keploy <proxy-pod>`.
- **Pods are stuck `Pending` or `CrashLoopBackOff`.** `kubectl describe pod -n keploy <pod>` shows why: too little CPU or memory, an image that can't be pulled, or a refused privileged pod (see [DaemonSet vs sidecar](/traffic-replay/connect-cluster/capture-mode/#troubleshooting)).
- **`A cluster named "<name>" already exists`.** Names are unique in an organization. Pick another, or [delete the old cluster](/traffic-replay/connect-cluster/manage-cluster/#delete-a-cluster).
- **You installed into the wrong cluster.** Run `helm uninstall k8s-proxy -n keploy` there, then install again against the right context.
- **A cluster that worked is now Inactive.** The proxy stopped or lost its network. If the access key was regenerated, run the install command again with the new key.

## Next

- [Record traffic](/traffic-replay/record-traffic/): record a deployment's live traffic as tests.
- [Manage a cluster](/traffic-replay/connect-cluster/manage-cluster/): change a setting, rotate the access key, upgrade the proxy, or delete the cluster.
- [Helm values](/traffic-replay/helm-values/): every value the chart takes.
