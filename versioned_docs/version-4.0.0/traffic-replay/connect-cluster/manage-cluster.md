---
id: manage-cluster
title: Manage a connected cluster
sidebar_label: Manage a cluster
description: "Change an installed k8s-proxy: list its settings with keploy k8s values, rotate or regenerate the access key, switch the capture mode, upgrade, restart, or delete the cluster."
keywords:
  - keploy k8s values
  - rotate access key
  - upgrade k8s-proxy
  - delete cluster
interface_switch: true
---

Everything chosen at install time can be changed on the running proxy. The CLI prints the exact command for each change; the Console rebuilds the install command for you.

<CLI>

## See what you can change

```bash
keploy k8s values
```

This lists the settings you can change on the installed proxy, each with the command that changes it and the one that undoes it. Run the command it prints; don't edit Keploy's resources with `helm` or `kubectl` by hand.

## Rotate the access key

```bash
keploy k8s connect --rotate-key
```

This issues a new access key and restarts the proxy with it. The old key stops working.

## Switch the capture mode

```bash
keploy k8s connect --mode sidecar --confirm
```

See [DaemonSet vs sidecar](/traffic-replay/connect-cluster/capture-mode/#switch-an-installed-cluster).

</CLI>

<Console>

## Re-run, upgrade or rekey from the Console

On the cluster's page, org admins see **Helm Command**. It opens **Cluster Installation Command**: the command to reconnect or upgrade the proxy, rebuilt with the cluster's current tunnel and DaemonSet settings.

<Screenshot src="/img/traffic-replay/console/cluster-helm-command.webp" alt="Cluster Installation Command: the Helm command with the access key hidden, the Regenerate access key warning, and the helm show values command" width="620" />

- **MySQL metadata (self-hosted).** Keploy doesn't store the DSN. Re-enter it in the dialog, or replace the placeholder in the copied command.
- **Regenerate access key** issues a new key and invalidates the current one at once. The cluster stops authenticating until you run the command again with the new key, or update the key's Secret. This can't be undone.

## The cluster's ⋮ menu

**Update Proxy** and **Restart Proxy** show only while the cluster is **Active**.

<Screenshot src="/img/traffic-replay/console/cluster-menu.webp" alt="An active cluster's page with its menu open: Rotate Encryption Key, Retire Old Key Versions, Delete Cluster, Update Proxy and Restart Proxy" />

| Action                                                  | What it does                                                                                                                                                                                                                                       |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Update Proxy**                                        | Shows the proxy's current and latest image, with **Update to Latest**. It can also roll a chosen version of the node agents out in waves (such as `10,25,50,100` percent of the nodes) with **Roll out agents**, which leaves the proxy untouched. |
| **Restart Proxy**                                       | Restarts the proxy                                                                                                                                                                                                                                 |
| **Rotate Encryption Key** / **Retire Old Key Versions** | Manage the key that encrypts recorded secrets (self-hosted)                                                                                                                                                                                        |
| **Delete Cluster**                                      | See below                                                                                                                                                                                                                                          |

## Delete a cluster

**Delete Cluster** disconnects the cluster from Keploy. This can't be undone.

- The cluster's apps stay, with their test sets and recordings. Each then shows **No cluster connected** under **Apps**, where you can delete it.
- The proxy keeps running in your cluster until you remove it: `helm uninstall k8s-proxy -n keploy`.
- A cluster that never connected shows **Created by mistake?** on its page, with a **Delete cluster** button.

</Console>

## Rules for every recording

A maximum recording duration, filters applied to every recording, and how replay pods are scheduled are in [Cluster settings](/traffic-replay/connect-cluster/cluster-settings/).

## All the Helm values

Every value the chart takes, with its default, is in [Helm values](/traffic-replay/helm-values/), or in the chart itself:

```bash
helm show values oci://docker.io/keploy/k8s-proxy-chart --version CHART_VERSION
```

Replace `CHART_VERSION` with the k8s-proxy chart version.
