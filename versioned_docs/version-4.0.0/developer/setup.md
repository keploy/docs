---
id: setup
title: Set up
sidebar_label: Set up
description: Connect your Kubernetes cluster to Keploy by installing the Keploy proxy with Helm, and install the Keploy CLI for local replay and CI.
tags:
  - K8s
  - developer
  - installation
keywords:
  - keploy k8s proxy install
  - connect cluster
  - helm keploy
  - keploy daemonset
  - keploy cli login
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

<div className="developer-doc" hidden />

To use Keploy on Kubernetes, install the Keploy proxy in your cluster and connect the cluster to Keploy. To replay tests on your machine or in CI, also install the Keploy CLI.

If your cluster already shows **Connected** on the **Clusters** page, go to [Install the CLI](#install-the-cli).

<AgentPrompt>

I want my Kubernetes cluster connected to Keploy and the Keploy CLI installed, so I can replay tests on my machine and in CI. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: `keploy --version`, `kubectl config current-context`, `helm version`, `kubectl get pods -n keploy` (is Keploy already installed?) and `docker version` (needed to replay on my machine). Install or update the Keploy CLI yourself if it's missing, with the page's install command (the script at `https://keploy.io/install.sh`), and tell me what you installed. Check that the nodes run Linux with kernel 5.10 or later.
2. Sign me in with `keploy login`: show me the code and wait while I approve it in my browser.
3. Ask me only what you can't find out yourself, and explain each choice in one line: is `kubectl` pointing at the right cluster, and does it already show **Connected** on the **Clusters** page (then skip to step 6)? Then: connect with the CLI's default settings (`keploy k8s setup`), or with the Keploy Console's installation command (needed to choose the deployment type, SaaS or Self-hosted — Self-hosted needs Enterprise or an Enterprise Trial, book a call at https://calendar.app.google/cXVaj6hbMUjvmrnt9; the capture mode, Sidecar or DaemonSet; the metadata backend, MongoDB or MySQL; or an ingress URL instead of the Keploy tunnel).
4. CLI path: run `keploy k8s setup` and follow the next command it prints each time.
5. Console path: ask me to click **Connect New Cluster**, set **Advanced settings**, and click **Connect to Cluster**. For DaemonSet mode, first run the page's two commands that create the `keploy` namespace and label it `pod-security.kubernetes.io/enforce=privileged`. Then ask me to run the copied installation command in my own terminal, since it holds the cluster's access key.
6. Check it worked: `kubectl get pods -n keploy` shows every pod `Running` (in DaemonSet mode, also one `k8s-proxy-daemonset-*` pod per node), the cluster shows **Connected** on the **Clusters** page (ask me to confirm), and `keploy --version` prints a version. If it stays Disconnected, read the `k8s-proxy` pod's logs and tell me what you find.
7. For CI, tell me to create a key under **Settings → API Keys** and set it as `KEPLOY_API_KEY` myself.
8. Tell me what you did and what changed, then offer the next step: record traffic (https://keploy.io/docs/developer/record.md).

Stop and ask me before you install anything into my cluster, change its namespaces, or create a key. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## Before you start

- `kubectl` and `helm` access to the cluster, with rights to create a namespace and install a Helm chart.
- Permission to connect clusters in Keploy (`cluster:mint`). If **Connect New Cluster** is disabled, ask your admin.
- Linux nodes with kernel 5.10 or later.

## Choose a capture mode

The capture mode is set when you connect the cluster, and it applies to every recording on that cluster.

|                                    | Sidecar (default)                                           | DaemonSet                                                           |
| ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------- |
| How it captures                    | Keploy injects an agent container into the pods it records. | A Keploy agent on each node captures traffic with eBPF. No sidecar. |
| Pods restart when recording starts | Yes                                                         | Yes, once, so that they come back up with capture attached          |
| Namespace requirement              | None                                                        | The `keploy` namespace must allow privileged pods                   |

For how DaemonSet mode works, see [DaemonSet & Auto-Replay](/docs/running-keploy/k8s-proxy-daemonset-architecture/).

## Connect your cluster

1. In the sidebar, open **Clusters** and click **Connect New Cluster**. The dialog shows a ready-to-use **Installation Command** with a generated cluster name and default settings.

![Connect New Cluster dialog with the installation command](/img/developer/setup-connect-cluster.webp)

2. To change the defaults, open **Advanced settings**:

   - **Cluster Name**: a name you'll recognize, for example `staging-us-east`. The installation command updates to match.
   - **How should Keploy reach this cluster?**: **Keploy tunnel** needs no inbound access. **Ingress URL** exposes the proxy at a URL that you enter. Self-hosted clusters always use an ingress URL.
   - **Deployment Type**: **SaaS** stores your test data in Keploy Cloud. **Self-hosted** keeps it in your cluster, and you also choose a **Metadata Backend** (MongoDB or MySQL). Self-hosted needs Enterprise or an Enterprise Trial; [book a call](https://calendar.app.google/cXVaj6hbMUjvmrnt9).
   - **Enable DaemonSet mode**: select it to use DaemonSet mode.

![Advanced settings in the Connect New Cluster dialog](/img/developer/setup-connect-advanced.webp)

3. Click **Connect to Cluster**. Keploy registers the cluster, copies the installation command to your clipboard and opens the cluster's page.
4. For DaemonSet mode only, allow privileged pods in the `keploy` namespace before you install:

   ```bash
   kubectl create namespace keploy --dry-run=client -o yaml | kubectl apply -f -
   kubectl label namespace keploy pod-security.kubernetes.io/enforce=privileged --overwrite
   ```

5. Run the installation command. It contains your cluster's access key and looks like this:

   ```bash
   helm upgrade --install k8s-proxy oci://docker.io/keploy/k8s-proxy-chart --version <version> \
     --namespace keploy --create-namespace \
     --set keploy.accessKey=<access-key> \
     --set keploy.clusterName=<cluster-name> \
     ...
   ```

:::tip Connect with an AI coding assistant
Instead of running the Helm command yourself, copy the prompt under **Ask your agent to connect your cluster** into your AI coding assistant. It installs Keploy and runs `keploy k8s setup` with the CLI's default settings. Use the Helm command when you need to choose the deployment type, capture mode or metadata backend.
:::

## Verify the installation

```bash
kubectl get pods -n keploy
```

Wait until every pod is `Running`. In DaemonSet mode, there is also one `k8s-proxy-daemonset-*` pod per node.

On the **Clusters** page, the cluster now shows **Connected**. Open it to see your workloads on the **Deployments** tab. You can now [record traffic](/docs/developer/record/).

## Install the CLI

The CLI replays tests on your machine, replays Keploy branches, and runs Keploy in CI.

1. Install the CLI:

   ```bash
   source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
   ```

2. Sign in:

   - **On your machine:** run `keploy login` and approve the code in your browser.
   - **In CI:** create a key under **Settings** → **API Keys** and set it as `KEPLOY_API_KEY`.

3. Verify the installation:

   ```bash
   keploy --version
   ```

Replaying on your machine also requires Docker. For the replay command, see [Replay on your machine](/docs/developer/manual-replay/#replay-on-your-machine). For Windows and other sign-in options, see [Install Keploy](/docs/server/install/#install) and [Sign in](/docs/server/install/#sign-in).

## Troubleshoot the connection

| Problem                                     | What to do                                                                                                                  |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| The cluster stays **Disconnected**          | Run `kubectl get pods -n keploy` and check the logs of the `k8s-proxy` pod. With an ingress URL, check that it's reachable. |
| DaemonSet pods are rejected by Pod Security | Run the namespace label command from step 4, then reinstall.                                                                |
| **Connect New Cluster** is disabled         | You need the `cluster:mint` permission. Ask your admin.                                                                     |

## Related

- [Kubernetes Setup](/docs/keploy-cloud/kubernetes/): a full walkthrough on a local kind cluster, with SSH port forwarding and ingress with TLS.
- [Traffic Replay quickstart](/docs/traffic-replay/quickstart/kubernetes/): connect a cluster and record a service end to end.
- [Cloud Replay Command Reference](/docs/keploy-cloud/cloud-replay/): self-hosted targeting with `--k8s-proxy-url`, and every other flag.
