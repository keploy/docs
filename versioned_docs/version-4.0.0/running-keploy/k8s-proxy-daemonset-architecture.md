---
id: k8s-proxy-daemonset-architecture
title: "Replay environments: where auto-replay runs"
sidebar_label: Replay environments
pagination_label: Replay environments
description: Where Keploy's auto-replay runs after a recording, in the source cluster or in a separate replay cluster, how to set each one up, and how DaemonSet capture is wired inside the cluster.
tags:
  - kubernetes
  - k8s proxy
  - daemonset
  - architecture
  - auto-replay
keywords:
  - keploy daemonset
  - eBPF capture
  - session ConfigMap
  - auto-replay modes
  - cluster-mode replay
---

import ProductTier from '@site/src/components/ProductTier';
import {KubernetesDiagram} from '@site/src/components/KeployDiagrams';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

This page explains where auto-replay runs after a recording ends, and how to set each environment up. For how Keploy captures traffic, see [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/). For install steps, see [Connect a cluster](/docs/traffic-replay/connect-cluster/). Values below are for `k8s-proxy-chart` 3.8.36 or later; run `keploy k8s values` to see the settings you can change on your cluster.

<KubernetesDiagram />

## Auto-replay environments

While a recording runs, and once more when it ends, the proxy auto-replays the new tests. `autoReplay.mode` sets where that replay runs:

| `autoReplay.mode` | Replay runs on                          | Pick it when                                                        |
| ----------------- | --------------------------------------- | ------------------------------------------------------------------- |
| `cluster`         | A second Kubernetes cluster you provide | The source cluster must get no replay pods.                         |
| `crd`             | The source cluster                      | You have no second cluster. This is what runs when you set nothing. |

Two rules to know:

- **Read-only recording has no auto-replay yet.** With `recording.readOnly=true`, the proxy has none of the pod write rights either mode needs, whatever `autoReplay.mode` says. Replaying those recordings outside Kubernetes needs a replay runner that isn't available yet. See [Read-only recording](/docs/traffic-replay/record-traffic/record-config/#read-only-recording).
- `cluster` mode needs `autoReplay.kubeconfigSecret.name`. If you set `autoReplay.mode=cluster` without it, the chart refuses to render. If `mode` is empty and no kubeconfig is set, the proxy logs a warning and replays in the source cluster (`crd`).

The mode applies to the whole proxy. To change it, run `helm upgrade` with the new value.

The default replay-start delay is **10 seconds** in both modes. This gives the replayed application time to bind its port before the first test case is sent. Change it with [Initial delay](/docs/traffic-replay/auto-replay/initial-delay/); a value of 0 is read as 10.

### `cluster`: a separate replay cluster

The source cluster gets no replay pods. Every replay runs in a second cluster that the proxy reaches through a kubeconfig.

```
┌── Source cluster (no replay pods) ────────────────────────────────────┐
│                                                                       │
│   [/record/stop] ──▶ k8s-proxy                                        │
│                       │ reads source Deployment (image, ports, env,   │
│                       │ ConfigMap/Secret refs), read-only           │
│                       │ rehydrates referenced ConfigMaps + Secrets    │
│                       │ into the replay namespace                     │
│                       │                                               │
└───────────────────────┼───────────────────────────────────────────────┘
                        │ kubeconfig (mounted as a Secret)
                        ▼
┌── Replay cluster (customer-managed) ──────────────────────────────────┐
│                                                                       │
│   ┌───────────────────────────────────────────────────────────┐      │
│   │ Replay namespace (e.g. keploy-replay)                     │      │
│   │                                                           │      │
│   │  Pod   <app>-rpl-xxxxxx                                   │      │
│   │   ├─ application container (image from source Deployment) │      │
│   │   └─ keploy-agent sidecar (replays mocks)                 │      │
│   │  Service  <app>-rpl-xxxxxx-svc                            │      │
│   │  NetPolicy <app>-rpl-xxxxxx-deny-egress                   │      │
│   │  Rehydrated ConfigMaps + Secrets                          │      │
│   │                                                           │      │
│   │  All resources cleaned up after the session ends.         │      │
│   └───────────────────────────────────────────────────────────┘      │
└───────────────────────────────────────────────────────────────────────┘
```

**What happens on `/record/stop`:**

1. The proxy reads the source Deployment's pod template (read-only).
2. It copies the ConfigMaps and Secrets the pod references (`envFrom`, `valueFrom`, volumes) into the replay namespace. ServiceAccount token Secrets are skipped because they only work in their own cluster.
3. It creates a standalone pod (`<app>-rpl-<random>`) running the application image with the Keploy agent, plus a Service and a NetworkPolicy that blocks all outgoing traffic except DNS. See [Network isolation](/docs/traffic-replay/auto-replay/how-it-works/#network-isolation).
4. It port-forwards through the replay cluster's API server to the agent and app ports, so the proxy needs no network route into the replay cluster.
5. When the replay ends, the proxy deletes the replay resources.

Replays write nothing to the source cluster. Reports and the Console's views are the same as for an in-cluster replay.

**Configuration:**

1. Create the replay namespace in the replay cluster. The chart cannot create it there.
2. Store the replay cluster's kubeconfig as a Secret in the `keploy` namespace:

   ```bash
   kubectl create secret generic replay-kubeconfig -n keploy \
     --from-file=kubeconfig=./replay-kubeconfig.yaml
   ```

3. Point the proxy at it:

   ```bash
   helm upgrade k8s-proxy oci://docker.io/keploy/k8s-proxy-chart --version CHART_VERSION \
     -n keploy --reuse-values \
     --set autoReplay.mode=cluster \
     --set autoReplay.kubeconfigSecret.name=replay-kubeconfig \
     --set autoReplay.namespace=keploy-replay
   ```

   Replace `CHART_VERSION` with the k8s-proxy chart version.

   The chart reads the `kubeconfig` key of the Secret (`autoReplay.kubeconfigSecret.key`) and mounts it at `/etc/keploy/replay` (`autoReplay.kubeconfigSecret.mountPath`). To pull from a private registry, set `autoReplay.imagePullSecrets`.

The kubeconfig's account needs, **in the replay namespace only**: `create`, `get`, `list`, `update`, `patch` and `delete` on pods, services, networkpolicies, configmaps and secrets, plus `pods/portforward` and `pods/log`.

Use it in production when the source cluster must stay untouched. The cost is a second cluster; a small managed cluster with one or two nodes is usually enough, since replays are short and run one at a time per deployment.

## Capture mode and replay environment

[Capture mode](/docs/traffic-replay/connect-cluster/capture-mode/) and replay environment are independent: sidecar or DaemonSet capture works with either replay environment.

## How DaemonSet capture is wired

This section is reference detail for cluster admins. To choose a mode, see [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/).

1. **`k8s-proxy` Deployment.** The control plane in the `keploy` namespace. It serves the REST API the Console and CLI call (`/record/start`, `/record/stop`, `/test/start` and others) and starts auto-replay. With `selfHosted=false` (the default), tests, mocks and reports go to Keploy Cloud. With `selfHosted=true`, MongoDB and object storage run in your cluster.
2. **Session ConfigMaps.** On `/record/start`, the proxy writes a labelled ConfigMap per active recording in the release namespace. It names the target deployment and the containers to capture. Do not create or edit these by hand.
3. **`k8s-proxy-daemonset` DaemonSet.** One agent pod per node. Each agent loads its eBPF programs once at startup, watches the session ConfigMaps, captures traffic from the named containers on its node, and sends test cases and mocks back to the proxy.

To see active recording sessions:

```bash
kubectl get configmaps -n keploy \
  -l keploy.io/recording-session=true \
  -L keploy.io/target-namespace,keploy.io/deployment
```

## Related

- [Linux VM live record and replay](/docs/traffic-replay/connect-cluster/linux-vm/): the same two-binary pair (`k8s-proxy` + `keploy-agent`) deployed directly on Linux VMs without Kubernetes.
- [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/): the two capture modes, and how each works.
- [Connect a cluster](/docs/traffic-replay/connect-cluster/): install k8s-proxy and choose where your data is stored.
- [Kubernetes Proxy REST API](/docs/running-keploy/k8s-proxy-api/): drive recording and replay through REST.
- [Recording Filters](/docs/running-keploy/recording-filters/): choose which requests get captured.
- [Capture loss](/docs/running-keploy/capture-loss/): warnings when the agent misses traffic.
