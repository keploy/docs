---
id: k8s-proxy-helm-rollback
title: Roll back k8s-proxy from 3.8.x to 3.6.9–3.7.x
sidebar_label: Helm Rollback (3.6.9–3.7.x)
description: How to prevent and resolve Helm resource-policy keep errors when rolling back a k8s-proxy release from v3.8.x to v3.6.9–v3.7.x.
tags:
  - kubernetes
  - k8s proxy
  - helm
  - rollback
  - upgrade
  - troubleshooting
keywords:
  - k8s-proxy helm rollback
  - resource-policy keep
  - no Secret with the name k8s-proxy-shared-token found
  - sharedToken autoCreate
  - helm rollback 3.6.9
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Enterprise" offerings="Self-Hosted, Dedicated" />

When you upgrade a `k8s-proxy` Helm release from `v3.6.9–v3.7.x` to `v3.8.x` and later run `helm rollback` back to the pre-`v3.8` revision, Helm can abort on live resources that the older chart annotated with `"helm.sh/resource-policy": keep` and the newer chart stopped rendering in its release manifest.

Rollbacks between `v3.8.x` revisions (for example, `v3.8.25` → `v3.8.34` → `helm rollback <release> 1`) are **not affected**, because neither revision renders those retired manifests.

## Why `helm rollback` fails

Helm reads `helm.sh/resource-policy: keep` from the **live** object in Kubernetes. When a newer chart stops rendering a kept object, Helm leaves the object running in the cluster and removes it from the new release manifest.

When you later run `helm rollback` back to the older revision, Helm sees that the object already exists in the cluster, looks for it in the current revision's manifest to compute a three-way patch, and aborts when the current revision does not list it.

## Errors you may see

| Kept resource                                            | Older chart versions                           | Helm 3 error                                                                           | Helm 4 error                                                                                            |
| -------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `Secret/<fullname>-shared-token`                         | `<= v3.7.10` (omitted in `>= v3.7.11` default) | `Error: no Secret with the name "<fullname>-shared-token" found`                       | `Error: original object Secret with the name "<fullname>-shared-token" not found`                       |
| `CustomResourceDefinition/recordingsessions.keploy.io`   | `<= v3.7.2` cluster-scoped DaemonSet           | `Error: no CustomResourceDefinition with the name "recordingsessions.keploy.io" found` | `Error: original object CustomResourceDefinition with the name "recordingsessions.keploy.io" not found` |
| `CustomResourceDefinition/replaysessions.keploy.io`      | `<= v3.6.x` cluster-scoped DaemonSet           | `Error: no CustomResourceDefinition with the name "replaysessions.keploy.io" found`    | `Error: original object CustomResourceDefinition with the name "replaysessions.keploy.io" not found`    |
| `NetworkPolicy/<release>-minio` (retired MinIO subchart) | `<= v3.7.55` before SeaweedFS                  | `Error: no NetworkPolicy with the name "<release>-minio" found`                        | `Error: original object NetworkPolicy with the name "<release>-minio" not found`                        |

`<fullname>` is `<release>-k8s-proxy`, or `<release>` when the release name already contains `k8s-proxy` (unless `fullnameOverride` is set).

## Prevent the rollback error before upgrading

If you are upgrading from `<= v3.7.10` with a live `helm upgrade` and want one-command `helm rollback` back to that revision without deleting the live Secret first, keep the shared-token Secret in the release manifest during the upgrade:

```bash
helm upgrade <release> oci://docker.io/keploy/k8s-proxy-chart \
  --version <TARGET_VERSION> \
  --namespace <namespace> \
  --set sharedToken.autoCreate=false \
  -f values.yaml
```

Only use `sharedToken.autoCreate=false` with a live `helm upgrade` that has cluster `get secrets` permission. Do **not** set it under ArgoCD, `helm template`, or client-side `--dry-run`, where Helm `lookup` returns empty and would rotate the token.

## Prepare before running `helm rollback`

If you already upgraded from `v3.6.9–v3.7.10` with the default `sharedToken.autoCreate=true`, complete these checks before rolling back:

1. Confirm the target revision number in Helm history:

   ```bash
   helm history <release> -n <namespace>
   ```

2. Back up the current shared token and record its SHA-256 fingerprint:

   ```bash
   # Save the base64 token in your shell before deleting the kept Secret
   TOKEN_B64=$(kubectl -n <namespace> get secret <fullname>-shared-token -o jsonpath='{.data.token}')
   printf '%s' "$TOKEN_B64" | base64 -d | sha256sum | cut -c1-16
   ```

## Run the one-command remedy

Delete the kept live Secret and immediately run `helm rollback`. Because the live Secret is absent, Helm takes the `Create` path and recreates `<fullname>-shared-token` from the target revision's stored manifest with the original pre-upgrade token:

```bash
kubectl -n <namespace> delete secret <fullname>-shared-token && \
  helm rollback <release> <rev> -n <namespace> --wait
```

If you are rolling back to a cluster-scoped `<= v3.7.2` DaemonSet revision and Helm reports an orphaned kept CRD (and no active `RecordingSession` or `ReplaySession` custom resources exist), delete the kept CRD before rolling back:

```bash
kubectl delete crd recordingsessions.keploy.io replaysessions.keploy.io --ignore-not-found && \
  helm rollback <release> <rev> -n <namespace> --wait
```

:::caution Never delete a `PersistentVolumeClaim`
Do **not** delete any `PersistentVolumeClaim` (such as a MinIO or SeaweedFS volume) to work around a rollback error. For `<= v3.7.55` releases migrating off MinIO, follow the MinIO-to-SeaweedFS rollback procedure in the chart's `UPGRADING.md`.
:::

## Verify after `helm rollback`

1. Confirm that Helm recreated `<fullname>-shared-token` and compare its SHA-256 fingerprint against the backup you recorded before rollback:

   ```bash
   kubectl -n <namespace> get secret <fullname>-shared-token -o jsonpath='{.data.token}' \
     | base64 -d | sha256sum | cut -c1-16
   ```

   - If the hashes match (the default case, because `sharedToken.autoCreate=true` adopts the existing token without rotating it), no pod restart is required and DaemonSet agents continue authenticating without `401` errors.
   - Only if you manually rotated `data.token` **after** upgrading past `v3.7.10`, restore your backed-up token and restart both workloads so they hold the same credential:

     ```bash
     kubectl -n <namespace> patch secret <fullname>-shared-token --type=merge \
       -p "{\"data\":{\"token\":\"${TOKEN_B64}\"}}"
     kubectl -n <namespace> rollout restart deployment/<fullname> daemonset/<fullname>-daemonset
     ```

2. Confirm the release status and pod readiness:

   ```bash
   helm status <release> -n <namespace>
   kubectl -n <namespace> get pods
   ```

   Expect `STATUS: deployed` and all `k8s-proxy` and `k8s-proxy-daemonset` pods in `Ready` state.

---

## Related

- [Kubernetes Setup](/docs/keploy-cloud/kubernetes/) — install and configure `k8s-proxy` via Helm or GitOps.
- [Deploy Keploy with Flux CD](/docs/keploy-cloud/gitops-flux/) — declarative `HelmRelease` upgrades and remediation.
- [K8s Proxy DaemonSet Architecture & Auto-Replay Environments](/docs/running-keploy/k8s-proxy-daemonset-architecture/) — how the control plane and node agents share `<fullname>-shared-token`.
