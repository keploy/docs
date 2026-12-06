---
id: k8s-proxy-daemonset-architecture
title: "Replay environments: where auto-replay runs"
sidebar_label: Replay environments
pagination_label: Replay environments
description: Where Keploy's auto-replay runs after a recording - in a separate replay cluster, on a Docker host runner, or in the source cluster - and how to set each one up.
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
  - replay-runner
  - docker daemon replay
---

import ProductTier from '@site/src/components/ProductTier';
import {KubernetesDiagram} from '@site/src/components/KeployDiagrams';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

This page explains where auto-replay runs after a recording ends, and how to set each environment up. For how Keploy captures traffic, see [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/). For install steps, see the [K8s Proxy quickstart](/docs/quickstart/k8s-proxy/). Values below are for `k8s-proxy-chart` 3.8.36; run `keploy k8s values` to see the settings you can change on your cluster.

<KubernetesDiagram />

## Auto-replay environments

When a recording ends (its cooldown window expires or `/record/stop` is called), the proxy auto-replays the new test sets. `autoReplay.mode` sets where that replay runs:

| `autoReplay.mode` | Replay runs on                          | Pick it when                                                                                                                 |
| ----------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `cluster`         | A second Kubernetes cluster you provide | The source cluster must get no replay writes. This is the binary default when `mode` is empty.                               |
| `runner`          | A Docker host outside the cluster       | You do not want replay pods scheduled in Kubernetes at all. **Not available yet**, see [Mode A](#mode-a-runner-docker-host). |
| `crd`             | The source cluster                      | Legacy in-cluster path, kept for backwards compatibility.                                                                    |

Two rules to know:

- `recording.readOnly=true` forces `runner`, whatever `autoReplay.mode` says, because read-only RBAC grants none of the pod writes the other modes need.
- `cluster` mode needs `autoReplay.kubeconfigSecret.name`. If you set `autoReplay.mode=cluster` without it, the chart refuses to render. If `mode` is empty and no kubeconfig is set, the proxy logs a warning and falls back to `crd`, which writes to the source cluster.

The mode applies to the whole proxy. To change it, run `helm upgrade` with the new value.

The default replay-start delay is **10 seconds** in every mode. This gives the replayed application time to bind its port before the replayer fires the first test case. Callers can override it via `auto_replay_config.delay` in the `/record/start` body; a value of 0 is read as 10.

### Mode A: `runner` (Docker host)

:::caution Not available yet
The `keploy-replay-runner` binary isn't published for download yet, so you can't set this mode up today. Use `cluster` mode, or the default in-cluster replay. This section describes how the mode works, for when the runner ships. The runner will also need a route to the proxy's ingress URL: the Keploy tunnel doesn't carry `/replay-jobs`.
:::

```
[/record/stop]
      │
      ▼
k8s-proxy
  • POSTs a CreateReplayJobRequest to its own
    /replay-jobs endpoint, which puts a ReplayJob
    in an in-memory store with status=pending

(somewhere outside the cluster, on a host with Docker installed)
keploy-replay-runner   ─poll──▶  k8s-proxy /replay-jobs/poll
   binary                       (HTTPS, shared bearer token)
      │
      │ receives a job:
      │   { record_id, test_set_ids[], image, env, app_port, ... }
      │ downloads test cases + mocks from k8s-proxy via HTTP
      │   and stages them on local disk
      ▼
   keploy test --cmd-type docker -c "docker run … <image>" …
      │   starts the application container and the keploy
      │   agent on the same user-defined Docker network,
      │   runs the replayer and writes the reports
      ▼
   both containers removed after the run
      │
      │ POST /replay-jobs/{jobID}/complete
      ▼
k8s-proxy
  • stores the report
  • surfaces the run on the Console reports dashboard
```

The runner is a standalone binary (`keploy-replay-runner`). The chart does not deploy it: install it on a machine with Docker, point it at the proxy with the shared token, and run it as a service (systemd, launchd or similar).

**Proxy side:**

```bash
helm upgrade k8s-proxy oci://docker.io/keploy/k8s-proxy-chart --version <CHART_VERSION> \
  -n keploy --reuse-values \
  --set autoReplay.mode=runner
```

**Runner side** (flags, or the matching environment variables):

| Flag             | Env                   | Description                                                                                     |
| ---------------- | --------------------- | ----------------------------------------------------------------------------------------------- |
| `--platform-url` | `KEPLOY_PLATFORM_URL` | The proxy's externally reachable URL (its ingress URL). Required.                               |
| `--shared-token` | `KEPLOY_SHARED_TOKEN` | Bearer token, from the proxy's `<release>-shared-token` Secret. Required.                       |
| `--runner-id`    | `KEPLOY_RUNNER_ID`    | Stable ID for this runner, used for heartbeats and job assignment. Defaults to the hostname.    |
| `--keploy-bin`   | `KEPLOY_BIN`          | Path to the `keploy` binary that runs the replay. Required.                                     |
| `--work-dir`     | (none)                | Scratch folder for downloaded tests, mocks and reports. Default `$TMPDIR/keploy-replay-runner`. |
| `--cluster-name` | `KEPLOY_CLUSTER_NAME` | Optional. When set, the runner picks up only jobs for this cluster.                             |

The runner sends heartbeats while a job runs and posts the report to `/replay-jobs/{jobID}/complete`. The proxy never connects to the runner's host; it only serves the queue.

Use it when you have a dedicated VM for test runs, or when the replay environment must be separate from production. The cost is one more machine to operate.

### Mode B: `cluster` (separate replay cluster)

The source cluster stays read-only. Every replay runs in a second cluster that the proxy reaches through a kubeconfig.

```
┌── Source cluster (read-only RBAC) ────────────────────────────────────┐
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
3. It creates a standalone pod (`<app>-rpl-<random>`) running the application image with the Keploy agent, plus a Service and a deny-all-egress NetworkPolicy.
4. It port-forwards through the replay cluster's API server to the agent and app ports, so the proxy needs no network route into the replay cluster.
5. When the replay ends, the proxy deletes the replay resources.

Replays write nothing to the source cluster. The report and dashboard views are the same as in `runner` mode.

**Configuration:**

1. Create the replay namespace in the replay cluster. The chart cannot create it there.
2. Store the replay cluster's kubeconfig as a Secret in the `keploy` namespace:

   ```bash
   kubectl create secret generic replay-kubeconfig -n keploy \
     --from-file=kubeconfig=./replay-kubeconfig.yaml
   ```

3. Point the proxy at it:

   ```bash
   helm upgrade k8s-proxy oci://docker.io/keploy/k8s-proxy-chart --version <CHART_VERSION> \
     -n keploy --reuse-values \
     --set autoReplay.mode=cluster \
     --set autoReplay.kubeconfigSecret.name=replay-kubeconfig \
     --set autoReplay.namespace=keploy-replay
   ```

   The chart reads the `kubeconfig` key of the Secret (`autoReplay.kubeconfigSecret.key`) and mounts it at `/etc/keploy/replay` (`autoReplay.kubeconfigSecret.mountPath`). To pull from a private registry, set `autoReplay.imagePullSecrets`.

The kubeconfig's account needs, **in the replay namespace only**: `create`, `get`, `list`, `update`, `patch` and `delete` on pods, services, networkpolicies, configmaps and secrets, plus `pods/portforward` and `pods/log`.

Use it in production when the source cluster must stay untouched. The cost is a second cluster; a small managed cluster with one or two nodes is usually enough, since replays are short and run one at a time per deployment.

## Pick a combination

[Capture mode](/docs/traffic-replay/connect-cluster/capture-mode/) and replay environment are independent. Any combination works. The `runner` rows apply once the runner is available:

| You want                                                                      | Capture mode | Replay environment |
| ----------------------------------------------------------------------------- | ------------ | ------------------ |
| The quickest setup, with a Docker host outside the cluster                    | Sidecar      | `runner`           |
| No pod spec changes, with a Docker host outside the cluster                   | DaemonSet    | `runner`           |
| Read-only access to the source namespace and a second cluster for replay      | DaemonSet    | `cluster`          |
| Read-only access to the source namespace, no spare cluster, but a Docker host | DaemonSet    | `runner`           |

## Related

- [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/): the two capture modes, and how each works.
- [K8s Proxy overview](/docs/quickstart/k8s-proxy-overview/): what the proxy is and how to set it up.
- [Kubernetes Proxy REST API](/docs/running-keploy/k8s-proxy-api/): drive recording and replay through REST.
- [Recording Filters](/docs/running-keploy/recording-filters/): choose which requests get captured.
- [Capture loss](/docs/running-keploy/capture-loss/): warnings when the agent misses traffic.
