---
id: capture-mode
title: DaemonSet v/s Sidecar
sidebar_label: DaemonSet v/s Sidecar
pagination_label: DaemonSet v/s Sidecar
description: "DaemonSet or sidecar: the two capture modes of k8s-proxy. How each captures your services' traffic, what each needs from the cluster, the defaults in the CLI and the Console, how to switch, and how each works."
keywords:
  - daemonset
  - sidecar
  - ebpf
  - capture mode
  - keploy k8s connect --mode
interface_switch: true
---

Keploy records in one of two **capture modes**: **DaemonSet** or **sidecar**. The mode decides where Keploy's agent runs while it records. Both modes record the same tests; they differ in what they need from the cluster.

<CaptureModesDiagram />

|                  | DaemonSet                                                                                           | Sidecar                                                                                                                                                                                                                                                                  |
| ---------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| How it captures  | One node agent on each node, using eBPF                                                             | An agent container added to each recorded pod                                                                                                                                                                                                                            |
| App pods restart | Once when a recording starts, so the agent can attach                                               | When a recording starts, to add the agent (the pod then shows `2/2`, with a `keploy-agent` container), and again when it stops, to remove it                                                                                                                             |
| Needs            | A privileged pod per node; Linux 5.10 or later (6.4 or later on arm64). App pods stay unprivileged. | A root `keploy-agent` container with eBPF capabilities and `hostPath` mounts in each recorded pod, so the app's namespace must allow them. With Low-latency capture (the Console default) it is a privileged container. The injection webhook needs cluster-wide rights. |
| Pick it when     | You can run a privileged node agent                                                                 | Your nodes can't run the eBPF node agent, or you can't run a DaemonSet                                                                                                                                                                                                   |

## The defaults differ

- **`keploy k8s connect`** installs **DaemonSet** mode.
- **The Console's** install command uses **sidecar** mode unless you tick **Enable DaemonSet mode**.
- **The Helm chart's** own default is sidecar (`daemonset.enabled=false`).

<CLI>

## Choose it from the CLI

```bash
keploy k8s connect --context KUBE_CONTEXT                  # DaemonSet
keploy k8s connect --context KUBE_CONTEXT --mode sidecar   # sidecar
```

Replace `KUBE_CONTEXT` with the cluster's kube context, from `kubectl config get-contexts`.

### Install into one namespace

If you can't get cluster-wide rights, install into a namespace you manage:

```bash
keploy k8s connect --context KUBE_CONTEXT --namespace shop
```

Keploy then records only that namespace's services.

</CLI>

<Console>

## Choose it from the Console

In **Connect New Cluster**, open **Advanced settings** and tick **Enable DaemonSet mode**. The dialog then shows **Before installing (DaemonSet mode)**: the node agent needs `hostPID` and `SYS_PTRACE`, so the `keploy` namespace has to allow privileged pods. Run these first:

```bash
kubectl create namespace keploy --dry-run=client -o yaml | kubectl apply -f -
kubectl label namespace keploy pod-security.kubernetes.io/enforce=privileged --overwrite
```

The install command gets `--set daemonset.enabled=true`.

<Screenshot src="/img/traffic-replay/console/connect-daemonset.webp" alt="The install command with daemonset.enabled=true, and the Before installing (DaemonSet mode) box with the namespace label commands" width="560" />

</Console>

## Switch an installed cluster

```bash
keploy k8s connect --mode sidecar --confirm      # DaemonSet to sidecar
keploy k8s connect --mode daemonset --confirm    # sidecar to DaemonSet
```

`--confirm` agrees to the switch. Without it, the command only explains what would change.

With Helm, the same switch is `daemonset.enabled=true` or `false`. Both modes store data the same way, so your tests, reports and auto-replay history are all still there after a switch.

## What depends on the mode

- **Low-latency capture** is a sidecar-mode setting. With it on, the sidecar reads traffic with eBPF, as the node agents do, so requests never pass through Keploy and no Keploy CA is installed in your app. It's on by default in the Console for a deployment with no saved settings, and off from the CLI when nothing is saved. It needs an agent memory limit of at least 288 MB. See [Record config](/traffic-replay/record-traffic/record-config/#low-latency-capture).
- **Read-only recording** (`recording.readOnly=true`), for clusters that refuse write access to a third-party workload, needs DaemonSet mode. It has no auto-replay yet: see [Read-only recording](/traffic-replay/record-traffic/record-config/#read-only-recording).
- **Where auto-replay runs** doesn't depend on the mode. See [Replay environments](/running-keploy/k8s-proxy-daemonset-architecture/).

## How each mode works

<Tabs groupId="capture-mode">
<TabItem value="daemonset" label="DaemonSet" default>

In **DaemonSet mode**, one Keploy agent runs on each node and captures traffic from there with eBPF. Your pods' specs are not changed.

**Why DaemonSet mode.** In sidecar mode, an admission webhook injects a Keploy agent container into the pods you record. That needs write access to the application namespace, and a pod spec change on every recorded pod. DaemonSet mode removes the pod spec change. Recorded pods still restart once per recording: the proxy evicts them (respecting PodDisruptionBudgets) so they come back up under capture.

**The components**

1. **k8s-proxy**, in the `keploy` namespace. The Console and the CLI talk to it. It starts and stops recordings and starts auto-replay.
2. **One node agent per node** (the `k8s-proxy-daemonset` DaemonSet). When a recording starts, the proxy tells the agents which deployment and containers to capture. Each agent captures that traffic on its own node with eBPF and sends the test cases and mocks back to the proxy.

For the REST paths, the ConfigMaps the proxy and agents coordinate through, and a command to list active recordings, see [How DaemonSet capture is wired](/running-keploy/k8s-proxy-daemonset-architecture/#how-daemonset-capture-is-wired).

The agent pod runs with the `BPF`, `PERFMON`, `NET_ADMIN`, `SYS_PTRACE`, `SYS_RESOURCE` and `DAC_READ_SEARCH` capabilities, and with `SYS_ADMIN` unless you set `daemonset.includeSysAdmin=false` (the chart adds it by default). Your application pods get no extra capabilities. With DaemonSet mode on, the chart stops installing the sidecar-injection webhook.

**Node requirements**

- Linux kernel 5.10 or later on x86-64, 6.4 or later on arm64 (`daemonset.kernel.minVersion`). On an older node, the agent logs a warning and captures nothing.
- By default an agent runs on every Linux node. If you limit the agents to some nodes (`daemonset.nodeSelector`, `daemonset.tolerations`, `daemonset.affinity`), a recorded pod that lands on a node without an agent produces an **empty recording** with no warning on the record path. Use `daemonset.scheduling` to steer recorded pods onto agent nodes.

:::note Upgrading from an older chart
Older charts coordinated sessions through `RecordingSession` and `ReplaySession` custom resources. Charts from 3.8.31 on no longer use them and ignore `daemonset.crds.*`. If an older chart left the CRD behind, delete it with `kubectl delete crd recordingsessions.keploy.io`.
:::

</TabItem>
<TabItem value="sidecar" label="Sidecar">

In **sidecar mode**, Keploy adds its agent as a container **inside each pod you record**, and captures traffic from there. There's no node agent. Pick it when your nodes can't run the eBPF node agent, or you can't run a DaemonSet.

**What it needs**

- **Cluster-wide webhook rights and write access to the app's namespace.** An admission webhook injects the agent, so Keploy must be able to patch the app's deployments.
- **A pod spec change** on every recorded pod, for as long as the recording runs.
- **Elevated permissions in the app's namespace.** The injected `keploy-agent` runs as root with eBPF capabilities (`BPF`, `PERFMON`, `NET_ADMIN`, `SYS_RESOURCE`, `SYS_PTRACE`) and `hostPath` mounts, so the app's namespace must allow them. With Low-latency capture (the Console default), the container is `privileged: true` with `SYS_ADMIN`.

**What happens to your pods**

| When                | What you see                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| A recording starts  | The pods restart, to add the agent. Each then shows `2/2`, with a `keploy-agent` container next to your app. |
| The recording stops | The pods restart once more, to remove the agent.                                                             |

A single-replica service is briefly unavailable at each restart.

**Turn it on**

| From        | How                                                                                    |
| ----------- | -------------------------------------------------------------------------------------- |
| **CLI**     | `keploy k8s connect --context <context> --mode sidecar`                                |
| **Console** | It's the default. Leave **Enable DaemonSet mode** unticked in **Connect New Cluster**. |
| **Helm**    | It's the chart's default: `daemonset.enabled=false`.                                   |

</TabItem>
</Tabs>

Values on this page are for `k8s-proxy-chart` 3.8.36 or later. Run `keploy k8s values` to see the settings you can change on your cluster.

## Troubleshooting

- **The node agent pods don't start.** The namespace refuses privileged pods. Label it as shown above.
- **A local kind cluster: "no BPF filesystem mounted".** The node agent needs `/sys/fs/bpf`, which kind doesn't mount. `keploy k8s connect` prints the command that mounts it (`docker exec <node> mount -t bpf bpf /sys/fs/bpf`). The mount is lost when Docker or the node restarts.
- **arm64 nodes on an older kernel.** eBPF capture needs Linux 6.4 or later on arm64 (5.10 or later on x86-64). Upgrade the node image, or use sidecar.
- **Sidecar: "no pods came up with the keploy sidecar within 60s".** The recording started, but the pods are slow to restart. Check them with `kubectl get pods -n <namespace>`, and look for image pulls or failing readiness probes.
- **DaemonSet: a recording is empty.** The recorded pod landed on a node with no agent. See **Node requirements** in the DaemonSet tab above.

## Related

- [Replay environments](/running-keploy/k8s-proxy-daemonset-architecture/): where auto-replay runs after a recording.
- [Record config](/traffic-replay/record-traffic/record-config/): the recording settings, low-latency capture included.
- [Capture loss](/running-keploy/capture-loss/): warnings when the agent misses traffic.
