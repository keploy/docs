---
id: k8s-proxy-helm-rollback
title: Roll back k8s-proxy to v3.7.x or earlier
sidebar_label: Helm Rollback (<= v3.7.x)
description: How to roll back a k8s-proxy Helm release from v3.7.11+ or v3.8.x to v3.7.x or earlier without hitting Helm resource-policy keep errors or leaving orphaned resources.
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
  - no Namespace with the name keploy-autoreplay found
  - no Secret with the name k8s-proxy-shared-token found
  - original object Secret with the name k8s-proxy-shared-token not found
  - no CustomResourceDefinition with the name recordingsessions.keploy.io found
  - sharedToken autoCreate
  - helm rollback 3.6.9
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Enterprise" offerings="Self-Hosted, Dedicated" />

When you upgrade a `k8s-proxy` Helm release from `v3.7.x` or earlier (back through `v3.5.x`) to `v3.7.11` or later (including `v3.8.x`) and later run `helm rollback` back to the older revision, Helm can abort on live resources that the older chart annotated with `"helm.sh/resource-policy": keep` and the newer chart stopped rendering in its release manifest.

Rollbacks between `v3.8.x` revisions (for example, `v3.8.25` → `v3.8.34` → `helm rollback <release> 1`) are **not affected**, because neither revision renders those retired manifests. Installs where `sharedToken.autoCreate` is forced off while still rendering the Secret (`rbac.create=false`, `recording.readOnly=true` with DaemonSet, or a watched release namespace with replay stripping) are not affected by the Secret error because `<fullname>-shared-token` stays in their release manifest (note that setting `sharedToken.existingSecret` omits `<fullname>-shared-token` from `>= v3.7.11` manifests and is **still affected** when rolling back to `<= v3.7.10`, and cluster-scoped DaemonSet installs at `v3.6.31`–`v3.7.54` are still affected by the kept `Namespace/keploy-autoreplay` when rolling back from `>= v3.7.55`).

:::important Act before running `helm rollback`
Use the [recommended no-delete `helm upgrade` downgrade](#recommended-downgrade-with-helm-upgrade-no-deletes) **before** running `helm rollback`. A failed `helm rollback` leaves the release half-applied and records a failed revision whose manifest is the target revision's manifest—causing any later rollback or retry to leave unkept newer-chart objects (such as the cluster-wide `MutatingWebhookConfiguration` and RBAC grants) **orphaned** in the cluster. If you already hit the error, follow [Already hit the error? Recover and clean up orphans](#already-hit-the-error-recover-and-clean-up-orphans).
:::

## Why `helm rollback` fails

Helm reads `helm.sh/resource-policy: keep` from the **live** object in Kubernetes. When a newer chart stops rendering a kept object, Helm leaves the object running in the cluster and removes it from the new release manifest.

When you later run `helm rollback` back to the older revision, Helm sees that the object already exists in the cluster, looks for it in the current revision's manifest to compute a three-way patch, and aborts when the current revision does not list it.

## Errors you may see

| Kept resource                                                                             | Older chart versions                                                                                                 | Helm 3 error                                                                           | Helm 4 error                                                                                            |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `Namespace/keploy-autoreplay`                                                             | `v3.6.31`–`v3.7.54` cluster-scoped DaemonSet (`daemonset.createReplayNamespace=true`), rolled back from `>= v3.7.55` | `Error: no Namespace with the name "keploy-autoreplay" found`                          | `Error: original object Namespace with the name "keploy-autoreplay" not found`                          |
| `Secret/<fullname>-shared-token`                                                          | `<= v3.7.10` (omitted in `>= v3.7.11` default and when `sharedToken.existingSecret` is set)                          | `Error: no Secret with the name "<fullname>-shared-token" found`                       | `Error: original object Secret with the name "<fullname>-shared-token" not found`                       |
| `CustomResourceDefinition/recordingsessions.keploy.io`                                    | `<= v3.7.2` cluster-scoped DaemonSet (`daemonset.namespaced=false`, `daemonset.crds.install=true`)                   | `Error: no CustomResourceDefinition with the name "recordingsessions.keploy.io" found` | `Error: original object CustomResourceDefinition with the name "recordingsessions.keploy.io" not found` |
| `CustomResourceDefinition/replaysessions.keploy.io`                                       | `<= v3.6.36` cluster-scoped DaemonSet                                                                                | `Error: no CustomResourceDefinition with the name "replaysessions.keploy.io" found`    | `Error: original object CustomResourceDefinition with the name "replaysessions.keploy.io" not found`    |
| `NetworkPolicy/<release>-minio` (incomplete/failed MinIO migration)                       | `<= v3.7.55` before SeaweedFS                                                                                        | `Error: no NetworkPolicy with the name "<release>-minio" found`                        | `Error: original object NetworkPolicy with the name "<release>-minio" not found`                        |
| `PersistentVolumeClaim/<release>-minio` (completed migration through `v3.7.56`–`v3.8.33`) | `<= v3.7.55` before SeaweedFS                                                                                        | `spec is immutable after creation`                                                     | `spec is immutable after creation`                                                                      |

Helm applies `Namespace` before `Secret` and `CustomResourceDefinition`, so on cluster-scoped DaemonSet installs at `v3.6.31`–`v3.7.54` rolled back from `>= v3.7.55`, the `Namespace/keploy-autoreplay` error fires first (including on `v3.7.11`–`v3.7.54` revisions that are unaffected by the Secret error).

`<fullname>` is `<release>-<nameOverride>` (where `nameOverride` defaults to `k8s-proxy`), or `<release>` when the release name already contains `<nameOverride>`, unless `fullnameOverride` is set.

## Recommended: downgrade with `helm upgrade` (no deletes)

Instead of `helm rollback`, run `helm upgrade` to the target chart version using the target revision's saved values. Unlike `helm rollback`, `helm upgrade` adopts live Helm-owned kept objects omitted from the current revision, preserves `<fullname>-shared-token` via the target chart's `lookup`, keeps `Namespace/keploy-autoreplay`, the `RecordingSession` and `ReplaySession` CRDs, all custom resources, and MinIO PVCs intact, and deletes every newer-chart-only object that does not carry `helm.sh/resource-policy: keep` (zero unkept orphans).

This path is verified on Helm 3 and Helm 4 for `selfHosted=false`, `selfHosted=true` without bundled MinIO, and completed self-hosted MinIO-to-SeaweedFS migrations (`<= v3.7.55`). For bundled MinIO installs (including the pullable MinIO image requirement and incomplete migrations), read [Self-hosted MinIO-to-SeaweedFS (`<= v3.7.55`)](#minio-to-seaweedfs) before running the downgrade.

1. Inspect Helm history to find the target revision number and chart version:

   ```bash
   helm history <release> -n <namespace>
   ```

2. Record the current shared-token fingerprint so you can verify it stays unchanged:

   ```bash
   kubectl -n <namespace> get secret <fullname>-shared-token -o jsonpath='{.data.token}' \
     | base64 -d | sha256sum | cut -c1-16
   ```

3. Export the target revision's values and downgrade with `helm upgrade`:

   ```bash
   helm get values <release> -n <namespace> --revision <target-rev> -o yaml > values-target.yaml
   helm upgrade <release> oci://docker.io/keploy/k8s-proxy-chart \
     --version <target-chart-version> \
     -n <namespace> -f values-target.yaml --wait
   ```

## GitOps and Flux CD

- **Do not run manual `helm rollback`** on a Flux-managed `HelmRelease`: Flux's `helm-controller` will reconcile the cluster back to the version pinned in Git.
- **Roll back through Git instead:** revert `spec.chart.spec.version` (and any changed values) in your `HelmRelease` manifest to the target version. Flux executes the same no-delete `helm upgrade` adoption path described above—preserving `<fullname>-shared-token`, `Namespace/keploy-autoreplay`, CRDs, and CRs while removing unkept newer-chart-only objects cleanly.
- **Disable rollback remediation across boundary upgrades:** Flux's automatic `upgrade.remediation` with `strategy: rollback` invokes `helm rollback` on upgrade failure and hits the same `resource-policy: keep` boundary when upgrading from `<= v3.7.10`, from `v3.6.31`–`v3.7.54` cluster-scoped DaemonSet to `>= v3.7.55`, or from `<= v3.7.55` with bundled MinIO. Leave rollback remediation disabled for those boundary upgrades and revert in Git if needed.

## Already hit the error? Recover and clean up orphans

If you already ran `helm rollback` and hit one of the errors above, Helm recorded a failed revision whose manifest matches the target revision and left the release half-applied. Running another `helm rollback`—or even deleting the Secret and retrying—will leave unkept newer-chart-only objects orphaned in the cluster (for example, rolling `v3.8.34` → `v3.6.9` on a cluster-scoped DaemonSet orphans 7 objects, including the cluster-wide `MutatingWebhookConfiguration/<fullname>-keploy-ds-scheduling`, stale `release`/`replay` Roles and RoleBindings, `ServiceAccount/<fullname>-replay`, and `Service/<fullname>-dedup`).

### Option 1: Re-establish the newer revision, then downgrade (recommended)

1. Run `helm upgrade` back to the newer chart version using its saved values (`<newer-rev>` from `helm history`) so Helm's current revision tracks all newer-chart objects again:

   ```bash
   helm get values <release> -n <namespace> --revision <newer-rev> -o yaml > values-newer.yaml
   helm upgrade <release> oci://docker.io/keploy/k8s-proxy-chart \
     --version <newer-chart-version> \
     -n <namespace> -f values-newer.yaml --wait
   ```

2. Run the [recommended no-delete `helm upgrade` downgrade](#recommended-downgrade-with-helm-upgrade-no-deletes) to `<target-chart-version>` with `<target-rev>`'s values. Helm removes every newer-chart-only object without `helm.sh/resource-policy: keep` (`0` unkept orphans) while keeping `<fullname>-shared-token`, `Namespace/keploy-autoreplay`, the CRDs, and all session CRs intact.

### Option 2: Manual orphan cleanup (when the newer chart is unavailable)

If you already completed a rollback from a failed revision and cannot pull the newer chart package, preview and delete only the objects that appear exclusively in `<newer-rev>`, do **not** carry `helm.sh/resource-policy: keep`, and are not `PersistentVolumeClaim`s (requires `yq` v4):

```bash
REL=<release> NS=<namespace> NEWER=<newer-rev> TARGET=<target-rev>

manifest_set() {
  helm get manifest "$REL" -n "$NS" --revision "$1" \
    | yq -N e 'select(.kind != null) | [.kind, .metadata.name, (.metadata.namespace // "-"), (.metadata.annotations["helm.sh/resource-policy"] // "-")] | join(" ")' - \
    | awk -v ns="$NS" 'NF==4 {if ($3=="-") $3=ns; print}' | sort -u
}

# 1. Preview unkept newer-only objects (never includes keep objects or PVCs):
manifest_set "$TARGET" | awk '{print $1" "$2" "$3}' > /tmp/target-objs.txt
manifest_set "$NEWER" \
  | awk 'NR==FNR{t[$0]=1; next} !(($1" "$2" "$3) in t) && $4=="-" && $1!="PersistentVolumeClaim"' \
      /tmp/target-objs.txt - \
  | tee /tmp/orphans.txt

# 2. Review /tmp/orphans.txt, then delete only the listed unkept orphans:
while read -r kind name ns _; do
  kubectl -n "$ns" delete "$kind/$name" --ignore-not-found
done < /tmp/orphans.txt
```

## Self-hosted MinIO-to-SeaweedFS (`<= v3.7.55`) {#minio-to-seaweedfs}

:::caution Never delete a `PersistentVolumeClaim`
Do **not** delete any `PersistentVolumeClaim` (MinIO or SeaweedFS) or pass `--cleanup-on-fail`, `--atomic`, or `--rollback-on-failure` during a MinIO-to-SeaweedFS upgrade.
:::

- **Incomplete or failed migration upgrade (`<= v3.7.55` → `>= v3.7.56`):** Do not run `helm rollback` or downgrade. Helm cannot roll back while MinIO's objects are kept and aborts with `Error: no NetworkPolicy with the name "<release>-minio" found` (Helm 4: `original object NetworkPolicy with the name "<release>-minio" not found`), leaving the release half-applied (MinIO and its PVC remain intact). Instead, address the reported upgrade error and re-run the same `helm upgrade`; every migration hook is idempotent.
- **Completed migration through `v3.8.34` or later:** Use the [recommended no-delete `helm upgrade` downgrade](#recommended-downgrade-with-helm-upgrade-no-deletes) to the target MinIO chart version with the target revision's saved values. This works across **all** MinIO revisions (including `<= v3.7.10`, `<= v3.7.2` cluster-scoped DaemonSet, and `v3.6.31`–`v3.7.54` cluster-scoped DaemonSet): MinIO returns on its exact kept `PersistentVolumeClaim/<release>-minio`, `k8s-proxy` points back at MinIO, unkept SeaweedFS objects are removed cleanly, and the next forward `helm upgrade` re-migrates any new writes made after the downgrade.
  - **Pullable MinIO image required:** public upstream MinIO images were withdrawn. If the target revision's saved values still reference a withdrawn upstream image, override `minio.image.*` on the downgrade command so the restored MinIO pod can pull and start (for example `--set minio.image.registry=docker.io --set minio.image.repository=bitnamilegacy/minio --set minio.image.tag=2025.6.13-debian-12-r0`, or your internal mirror—the same pullable image used for `seaweedfs.migration.minioImage`).
  - **When native `helm rollback` works:** native `helm rollback` to the MinIO revision succeeds cleanly **only** when that target revision renders none of the kept objects above—no kept Secret (`>= v3.7.11`), no kept `Namespace/keploy-autoreplay` (`v3.7.55`, or `v3.7.11`–`v3.7.54` with DaemonSet disabled, namespaced, or `daemonset.createReplayNamespace=false` / empty `daemonset.replayNamespace`), and no kept CRD (`>= v3.7.3` or `daemonset.crds.install=false`). On MinIO revisions `<= v3.7.10` (or cluster-scoped DaemonSet `v3.6.31`–`v3.7.54`), native `helm rollback` fails on the kept Secret or Namespace, leaving SeaweedFS resources orphaned and MinIO not restored.
- **Completed migration through `v3.7.56`–`v3.8.33`:** native `helm rollback` to a MinIO revision with no other kept-object conflict is reported as failed (`spec is immutable after creation` on MinIO's bound PVC), although Helm applies the rest of the manifest first so MinIO comes back on its kept volume and `k8s-proxy` points at it again. If the target revision also renders a kept Secret, Namespace, or CRD, native `helm rollback` aborts before restoring MinIO—use the [recommended no-delete `helm upgrade` downgrade](#recommended-downgrade-with-helm-upgrade-no-deletes) (with a pullable MinIO image) instead.

## Fallback: native `helm rollback` (before the first failure)

Only use this path if pulling the target chart for `helm upgrade` is not possible.

:::caution Does not apply to cluster-scoped DaemonSet `v3.6.31`–`v3.7.54` rolled back from `>= v3.7.55`
Unless `Namespace/keploy-autoreplay` was never rendered (`daemonset.createReplayNamespace=false` or empty `daemonset.replayNamespace`), there is **no safe delete** for that Namespace—deleting it cascades and deletes every replay object in it. Deleting only the Secret (and CRDs on `<= v3.7.2`) before running `helm rollback` fails on `Namespace/keploy-autoreplay` **after** deleting the Secret and CRs, leaving a failed revision with orphaned objects. Use the [recommended no-delete `helm upgrade` downgrade](#recommended-downgrade-with-helm-upgrade-no-deletes) (or [Option 1 recovery](#option-1-re-establish-the-newer-revision-then-downgrade-recommended)) as the only path for those installs.
:::

For eligible installs, you must delete **all** kept objects blocking the target revision together **before** running `helm rollback` for the first time—deleting only the Secret on a cluster-scoped `<= v3.6.30` DaemonSet install causes Helm to abort next on `recordingsessions.keploy.io`, creating a failed revision and leaving newer-chart objects orphaned.

1. Validate the target revision number before deleting anything:

   ```bash
   helm rollback <release> <target-rev> -n <namespace> --dry-run
   ```

2. Back up the live Secret to a file (stripping cluster-managed metadata so you can restore it verbatim if rollback fails) and record its SHA-256 fingerprint:

   ```bash
   kubectl -n <namespace> get secret <fullname>-shared-token -o json \
     | jq 'del(.metadata.resourceVersion, .metadata.uid, .metadata.creationTimestamp, .metadata.managedFields)' \
     > shared-token-backup.json
   jq -r '.data.token' shared-token-backup.json | base64 -d | sha256sum | cut -c1-16
   ```

   If `helm rollback` fails after the Secret has been deleted, restore it immediately so a `>= v3.7.11` proxy restart does not mint a new token and cause DaemonSet agents to fail with `401`:

   ```bash
   kubectl -n <namespace> apply -f shared-token-backup.json
   ```

3. If rolling back to a cluster-scoped `<= v3.6.30` DaemonSet revision (or `v3.6.31`–`v3.7.2` where the replay Namespace is not rendered), check existing session custom resources first:

   ```bash
   kubectl get recordingsessions.keploy.io,replaysessions.keploy.io -A
   ```

   :::caution Deleting a CRD deletes every custom resource of that kind
   Deleting `recordingsessions.keploy.io` or `replaysessions.keploy.io` permanently removes **all** `RecordingSession` and `ReplaySession` resources cluster-wide (both active and inactive). Use the [no-delete `helm upgrade` path](#recommended-downgrade-with-helm-upgrade-no-deletes) instead whenever any CR must be preserved.
   :::

4. Delete all blocking kept objects together and run `helm rollback`:

   ```bash
   # Installs with NO kept CRDs and NO kept replay Namespace
   # (daemonset.namespaced=true, daemonset.enabled=false, cluster-scoped <= v3.6.30
   # with daemonset.crds.install=false, or cluster-scoped v3.6.31-v3.7.10 with
   # daemonset.createReplayNamespace=false / empty replayNamespace and, for <= v3.7.2,
   # daemonset.crds.install=false):
   kubectl -n <namespace> delete secret <fullname>-shared-token && \
     helm rollback <release> <target-rev> -n <namespace> --wait

   # Cluster-scoped DaemonSet <= v3.6.30 (or v3.6.31-v3.7.2 with no kept replay Namespace),
   # ONLY after confirming no CRs need to be kept:
   kubectl -n <namespace> delete secret <fullname>-shared-token && \
     kubectl delete crd recordingsessions.keploy.io replaysessions.keploy.io --ignore-not-found && \
     helm rollback <release> <target-rev> -n <namespace> --wait
   ```

## Prevent the Secret rollback error before upgrading (no kept CRDs or replay Namespace)

If you are upgrading from `<= v3.7.10` with a live `helm upgrade` and you need native one-command `helm rollback` to work without deleting the Secret first, you can keep `<fullname>-shared-token` in the release manifest during the upgrade—**only** if the target revision renders neither a kept CRD nor the kept `Namespace/keploy-autoreplay`:

- namespaced DaemonSet (`daemonset.namespaced=true`);
- DaemonSet disabled (`daemonset.enabled=false`);
- cluster-scoped DaemonSet `<= v3.6.30` with `daemonset.crds.install=false`;
- cluster-scoped DaemonSet `v3.6.31`–`v3.7.10` only when the replay Namespace is also not rendered (`daemonset.createReplayNamespace=false` or empty `daemonset.replayNamespace`), and for `<= v3.7.2` also `daemonset.crds.install=false`.

```bash
helm upgrade <release> oci://docker.io/keploy/k8s-proxy-chart \
  --version <TARGET_VERSION> \
  --namespace <namespace> \
  --set sharedToken.autoCreate=false \
  -f values.yaml
```

On cluster-scoped DaemonSet installs that render kept CRDs (`<= v3.7.2`) or the kept `Namespace/keploy-autoreplay` (`v3.6.31`–`v3.7.54` upgraded to `>= v3.7.55`), `--set sharedToken.autoCreate=false` does **not** prevent native `helm rollback` from failing—use the [no-delete `helm upgrade` downgrade](#recommended-downgrade-with-helm-upgrade-no-deletes) instead. Only use `sharedToken.autoCreate=false` with a live `helm upgrade` that has cluster `get secrets` permission; do **not** set it under ArgoCD, `helm template`, or client-side `--dry-run`, where Helm `lookup` returns empty and would rotate the token.

## Verify after downgrading or rolling back

1. Confirm that `<fullname>-shared-token` exists and its SHA-256 fingerprint matches the value you recorded before the rollback:

   ```bash
   kubectl -n <namespace> get secret <fullname>-shared-token -o jsonpath='{.data.token}' \
     | base64 -d | sha256sum | cut -c1-16
   ```

   - When the hashes match (the default case, because `sharedToken.autoCreate=true` adopts the existing token without rotating it), DaemonSet agents continue authenticating without `401` errors.
   - Only if you manually rotated `data.token` **after** upgrading past `v3.7.10` and used the fallback delete path, patch your backed-up token onto the recreated Secret and restart both workloads so they hold the same credential:

     ```bash
     TOKEN_B64=$(jq -r '.data.token' shared-token-backup.json)
     kubectl -n <namespace> patch secret <fullname>-shared-token --type=merge \
       -p "{\"data\":{\"token\":\"${TOKEN_B64}\"}}"
     kubectl -n <namespace> rollout restart deployment/<fullname> daemonset/<fullname>-daemonset
     ```

2. Confirm release status, pod readiness, and that unkept newer-chart-only objects return `NotFound`:

   ```bash
   helm status <release> -n <namespace>
   kubectl -n <namespace> get pods
   # After downgrading to <= v3.7.x, expect NotFound for unkept v3.8-only objects:
   kubectl get mutatingwebhookconfiguration <fullname>-keploy-ds-scheduling
   ```

   Expect `STATUS: deployed`, all `k8s-proxy` and `k8s-proxy-daemonset` pods `Ready`, and `NotFound` for unkept newer-chart-only objects (such as `MutatingWebhookConfiguration/<fullname>-keploy-ds-scheduling`, `Service/<fullname>-dedup`, and `ServiceAccount/<fullname>-replay`).

3. **Expected kept leftovers from the newer chart:** every downgrade or rollback path intentionally leaves newer-chart objects that carry `helm.sh/resource-policy: keep`:

   - Downgrading from `v3.8.x` to a chart that predates the split DaemonSet agent RBAC (such as `v3.6.9`) leaves 5 kept objects:

     - `ClusterRole/<fullname>-daemonset-agent-role`
     - `ClusterRoleBinding/<fullname>-daemonset-agent-binding`
     - `Role/<fullname>-daemonset-agent-sessions`
     - `RoleBinding/<fullname>-daemonset-agent-sessions`
     - `ServiceAccount/<fullname>-daemonset`

     Because these include a cluster-wide RBAC grant, they are safe to delete once you are back on a chart version that does not use them and do not plan to re-upgrade (leave them in place if you plan to upgrade again).

   - Downgrading after a self-hosted MinIO-to-SeaweedFS migration also leaves `PersistentVolumeClaim/<release>-seaweedfs-data`. **Do not delete it** unless you have verified that no data written to SeaweedFS after the migration is needed.

---

## Related

- [Kubernetes Setup](/docs/keploy-cloud/kubernetes/) — install and configure `k8s-proxy` via Helm or GitOps.
- [Deploy Keploy with Flux CD](/docs/keploy-cloud/gitops-flux/) — declarative `HelmRelease` upgrades and remediation.
- [K8s Proxy DaemonSet Architecture & Auto-Replay Environments](/docs/running-keploy/k8s-proxy-daemonset-architecture/) — how the control plane and node agents share `<fullname>-shared-token`.
