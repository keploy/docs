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
  --version <version> --namespace keploy --create-namespace \
  --set keploy.accessKey=<access-key> \
  --set keploy.clusterName=<cluster-name> \
  --set keploy.tunnel.enabled=true
```

- `keploy k8s connect` runs this for you, with the tunnel.
- To expose the proxy yourself instead of using the tunnel, replace the last line with `--set keploy.ingressUrl=https://keploy-proxy.example.com`. See [How Keploy reaches the cluster](#how-keploy-reaches-the-cluster).

What it means for you:

- **What you run:** only k8s-proxy, in your cluster. There's no database or storage for you to run.
- **What leaves your network:** recorded test data, meaning requests, responses and the mocks of dependency calls. Recorded traffic can carry API keys, tokens and passwords: [Secret protection](/traffic-replay/record-traffic/secret-protection/) obfuscates or encrypts them.
- **In CI:** sign in with `KEPLOY_API_KEY`, and leave `KEPLOY_K8S_PROXY_URL` unset: it's for self-hosted clusters only. See [Run on every pull request](/traffic-replay/run-in-ci/).

</TabItem>
<TabItem value="self-hosted" label="Self-hosted (Enterprise)">

:::note Enterprise plan
Self-hosted is part of the [Enterprise plan](/traffic-replay/plans/#enterprise). [Talk to us](https://calendar.app.google/cXVaj6hbMUjvmrnt9) to set it up.
:::

Your tests, mocks and reports stay in your network. The proxy stores metadata in a database you run and recordings in your object storage. The Keploy Console (in your browser) and CI talk to the proxy directly. The proxy itself sends Keploy four things: its sign-in, its heartbeats, usage metering for each recording and replay (namespace, deployment, pod and node names, test and mock counts, resource use, and the recorded endpoint paths: URL paths and gRPC method names, no bodies), and a daily bug summary (bug counts and unsalted hash keys of pull requests, no test data). To turn the summary off, set `bugSummary.enabled=false` in the chart.

- **What you run:** k8s-proxy, a database for metadata (MongoDB or MySQL) and object storage for recordings (S3, GCS, Azure or MinIO).
- **How Keploy reaches it:** an ingress URL you expose. A self-hosted proxy has no tunnel.
- **How you install it:** with the Helm command from the Console, not with `keploy k8s connect`.

The full setup, with the Helm command and every value it takes, is in [Self-hosted](/traffic-replay/connect-cluster/self-hosted/).

</TabItem>
</Tabs>

|                          | Keploy Cloud                         | Self-hosted                                                                                                                                                                                                                                                                                                      |
| ------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests, mocks, reports    | In Keploy Cloud                      | In your database and object storage                                                                                                                                                                                                                                                                              |
| Reaching the cluster     | Keploy tunnel or ingress URL         | Ingress URL only                                                                                                                                                                                                                                                                                                 |
| Install with             | `keploy k8s connect`, or the Console | The Console's Helm command                                                                                                                                                                                                                                                                                       |
| What leaves your network | Recorded test data                   | The proxy's sign-in and heartbeats, usage metering for each recording and replay (namespace, deployment, pod and node names, test and mock counts, resource use, and the recorded endpoint paths: URL paths and gRPC method names, no bodies), and a daily bug summary unless you set `bugSummary.enabled=false` |

:::tip Keep the access key out of your values file
For GitOps (Argo CD, Flux), create a Secret yourself and point the chart at it with `keploy.existingSecret=<secret-name>`. The key name defaults to `access-key`; change it with `keploy.existingSecretKey`.
:::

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

```text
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
keploy k8s connect --context <context> --name orders-staging
```

It registers the cluster, installs the chart into the `keploy` namespace, and waits for the first heartbeat. That usually takes under a minute.

```text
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
   helm upgrade --install k8s-proxy oci://docker.io/keploy/k8s-proxy-chart --version <version> \
     --namespace keploy --create-namespace \
     --set keploy.accessKey='<access-key>' \
     --set keploy.clusterName='<cluster-name>' \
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

```text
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
