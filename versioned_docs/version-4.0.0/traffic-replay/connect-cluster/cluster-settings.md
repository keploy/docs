---
id: cluster-settings
title: Cluster settings
description: "Settings that apply to every recording and replay on a connected cluster: a maximum recording duration, global filters, and how replay pods are scheduled."
keywords:
  - cluster settings
  - max recording duration
  - global filters
  - replay scheduling
---

**Cluster settings** are rules for the **whole cluster**, set once by whoever runs it. They apply to every recording on it, whoever starts it. Open them with **Cluster settings** on the cluster's page in the Console.

| Setting                                           | What it controls                    | Default              |
| ------------------------------------------------- | ----------------------------------- | -------------------- |
| [Max recording duration](#max-recording-duration) | The longest any recording may run   | No limit             |
| [Global filters](#global-filters)                 | Filters applied to every recording  | None                 |
| [Replay scheduling](#replay-scheduling)           | Which nodes replay pods may land on | The chart's defaults |

Changes apply to **new recordings only**. A recording that's already running keeps the settings it started with.

## Max recording duration

A number and a unit, such as 30 **Minutes**. Leave it at **No limit** and recordings run until someone stops them.

With a limit set:

- The **Auto-stop after** field of **Start Recording** shows it, and leaving that field blank means the limit.
- A longer auto-stop is refused: "Exceeds the cluster limit of X."

Use it on a shared cluster, so a forgotten recording doesn't run for days.

## Global filters

Filters that are **added to every recording** on the cluster, on top of the ones each person sets. Use them as guardrails: for example, to keep health checks or an internal admin path out of every test set.

- Add one with **New filter**. For what a filter can match, see [Recording filters](/running-keploy/recording-filters/).
- In **Start Recording**, they show as read-only: "N cluster-wide filters will be applied". The person recording can't remove them.

## Replay scheduling

Needs k8s-proxy 3.8.35 or later.

A replay pod is built from your app's pod, so it copies the app's scheduling rules. That can strand it: if the app is pinned to dedicated nodes, the replay pod is too. Two switches drop those copied rules, **on replay pods only**:

| Switch                                                    | Removes from replay pods                                                                  | Chart default |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------- |
| **Drop copied app scheduling constraints on replay pods** | `nodeSelector`, `affinity`, `topologySpreadConstraints` and `nodeName`                    | Off           |
| **Also drop copied app tolerations on replay pods**       | The app's tolerations, so replay pods don't inherit tolerations for dedicated-node taints | Off           |

- `kubernetes.io/arch` and `kubernetes.io/os` are always kept, so a replay pod still matches your app's CPU architecture and OS.
- Recording pods are never touched.
- **Reset to chart defaults** goes back to what the Helm chart sets.

For example, turn the first one on when replay pods stay `Pending` because they're tied to nodes that are full or reserved.

## Related

- [Manage a cluster](/traffic-replay/connect-cluster/manage-cluster/): upgrade, restart or delete a cluster.
- [Where auto-replay runs](/traffic-replay/auto-replay/#where-it-runs): the namespace replay pods run in.
