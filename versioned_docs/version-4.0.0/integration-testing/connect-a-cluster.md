---
id: connect-a-cluster
title: Connect a cluster
description: Install Keploy's k8s-proxy into a Kubernetes cluster — Keploy Cloud or self-hosted (Enterprise), DaemonSet or sidecar capture, and the Helm values that matter.
keywords:
  - k8s-proxy helm
  - self-hosted keploy
  - daemonset
  - sidecar
  - kubernetes
interface_switch: true
---

Keploy reaches your services through **k8s-proxy**, a Helm chart you install once per cluster. It captures traffic, runs auto-replay, and serves your tests to CI. Install it from the terminal with `keploy k8s connect`, or with the Helm command the Console gives you.

## Install k8s-proxy

<CLI>

```bash
keploy k8s login            # prints a page and a code to approve
keploy k8s login --finish   # after you approve
keploy k8s connect
```

The CLI asks which kube context to use, installs k8s-proxy with Helm, and waits for its first heartbeat (up to 5 minutes). Useful flags:

- `--name <cluster>` names the cluster in Keploy. By default the name comes from the kube context.
- `--mode sidecar` captures through an agent next to each app instead of the default node agent.
- `--namespace <ns>` installs into one namespace you manage, with no cluster-wide rights.
- `--allow-production` is required when the context's name looks like production.

Every flag is in the [`keploy k8s` reference](/integration-testing/cli-keploy-k8s/#keploy-k8s-connect). `keploy k8s connect` installs a Keploy Cloud (SaaS) proxy that reaches Keploy over the outbound tunnel. For a self-hosted install or an ingress URL, use the Helm command from the Console (switch this page to **Console**) with the values below.

</CLI>

<Console>

In the Keploy Console, open **Clusters** and click **Connect New Cluster**. The dialog shows the Helm command for the new cluster. **Advanced settings** covers the choices on this page:

- **Cluster Name**, as it appears in Keploy.
- **How should Keploy reach this cluster?**: an outbound tunnel (the default), or an **Ingress URL**.
- **Deployment Type**: SaaS (Keploy Cloud) or Self-hosted (Enterprise plan).
- **Enable DaemonSet mode**: capture with a node agent instead of a sidecar.
- **Metadata Backend** for self-hosted installs: MongoDB (the default) or MySQL, with its DSN.

Click **Connect to Cluster**: the Console registers the cluster and copies the command, access key included. Run it with `kubectl` pointed at the cluster. The Console opens the cluster's page, which shows **Setup pending** until the proxy's first heartbeat arrives and then **Active**. The page checks for a couple of minutes; after that, reload it.

<Screenshot src="/img/integration-testing/console/connect-cluster.webp" alt="The Connect New Cluster dialog: the agent prompt, the Helm install command with the access key hidden, Advanced settings, and the Connect to Cluster button" width="600" />

</Console>

The sections below explain these choices as Helm values.

## Choose where the data lives

<Tabs groupId="deployment">
<TabItem value="saas" label="Keploy Cloud (SaaS)" default>

Tests, mocks and reports are stored in Keploy Cloud, and you use the Console at app.keploy.io. The proxy needs an access key and a cluster name, both from the Console:

```bash
helm upgrade --install k8s-proxy oci://docker.io/keploy/k8s-proxy-chart \
  --version <version> --namespace keploy --create-namespace \
  --set keploy.accessKey=<access-key> \
  --set keploy.clusterName=<cluster-name> \
  --set keploy.ingressUrl=https://keploy-proxy.example.com
```

`keploy.ingressUrl` is the URL the proxy is reachable at from outside the cluster, through your Ingress, a load balancer or a NodePort. If the cluster allows no inbound route, leave it empty and turn on the outbound tunnel instead. The proxy then dials Keploy Cloud over ordinary HTTPS egress:

```bash
  --set keploy.tunnel.enabled=true
```

</TabItem>
<TabItem value="self-hosted" label="Self-hosted (Enterprise)">

:::note Enterprise plan
Self-hosted is part of the [Enterprise plan](/integration-testing/plans/#enterprise). [Talk to us](https://calendar.app.google/cXVaj6hbMUjvmrnt9) to set it up.
:::

Your test data never leaves your network. The proxy stores metadata in a database you run and recordings in your object storage, and the Keploy Console (in your browser) and CI talk to the proxy directly. The proxy itself only signs in and sends heartbeats to Keploy:

```bash
helm upgrade --install k8s-proxy oci://docker.io/keploy/k8s-proxy-chart \
  --version <version> --namespace keploy --create-namespace \
  --set selfHosted=true \
  --set keploy.accessKey=<access-key> \
  --set keploy.clusterName=<cluster-name> \
  --set keploy.ingressUrl=https://keploy-proxy.internal.example.com \
  --set proxy.metadataBackend=sql \
  --set proxy.sql.existingSecret=keploy-sql \
  --set installMongoDB=false --set mongodb.enabled=false \
  --set objectStorage.provider=s3 \
  --set objectStorage.bucketName=keploy-recordings \
  --set objectStorage.region=us-east-1 \
  --set objectStorage.accessKey=<access-key-id> \
  --set objectStorage.secretKey=<secret-access-key>
```

- **Metadata.** `proxy.metadataBackend=sql` stores it in MySQL (or RDS, TiDB). Give it the DSN through a Secret (`proxy.sql.existingSecret`, key `sql-dsn`) rather than in `proxy.sql.dsn`. The default backend is a bundled MongoDB.
- **Recordings.** `objectStorage.provider` is `s3`, `gcs`, `azure` or `minio` (any S3-compatible store). Give the bucket's credentials with `objectStorage.accessKey` and `objectStorage.secretKey` (and `objectStorage.endpoint` for a store other than AWS). Only with `provider=minio` and no endpoint does the chart deploy a bundled store instead, which is fine for a trial.
- **Ingress.** `keploy.ingressUrl` is required: on a self-hosted install it's the only way in. The tunnel isn't available, and the chart refuses to install with both `selfHosted=true` and `keploy.tunnel.enabled=true`.
- **Encryption.** Recorded secrets are encrypted by default (`encryption=true`), with a key the chart creates and manages.

The CLI reaches a self-hosted cluster through its proxy. Set `KEPLOY_K8S_PROXY_URL` (or pass `--k8s-proxy-url`) wherever you run `keploy cloud` commands, including CI. If the proxy uses a self-signed certificate, also set `KEPLOY_TLS_SKIP_VERIFY=true`.

</TabItem>
</Tabs>

:::tip Keep the access key out of your values file
For GitOps (Argo CD, Flux), create a Secret yourself and point the chart at it with `keploy.existingSecret=<secret-name>`. The key name defaults to `access-key`; change it with `keploy.existingSecretKey`.
:::

## Choose a capture mode

|                                          | DaemonSet (default for `keploy k8s connect`)           | Sidecar                                        |
| ---------------------------------------- | ------------------------------------------------------ | ---------------------------------------------- |
| How it captures                          | A node agent on each node, using eBPF                  | An agent container injected into the app's pod |
| App pods restart when a recording starts | Once, so the agent can attach                          | Once, to inject the agent                      |
| Needs                                    | A privileged pod per node; Linux 5.10+ (6.4+ on arm64) | Permission to patch the app's deployments      |
| Pick it when                             | You can run a privileged node agent                    | Your cluster policy refuses privileged pods    |

With Helm, turn DaemonSet mode on with `--set daemonset.enabled=true`; the chart's own default is sidecar. To switch an installed cluster from the CLI, run `keploy k8s connect --mode sidecar --confirm` (or `--mode daemonset`).

## Check the install

```bash
kubectl get pods -n keploy
keploy k8s status
```

`keploy k8s status` shows whether the proxy's heartbeat reaches Keploy, and the next step to take. In the Console, the cluster's page shows its status, last heartbeat and proxy version, and lists the deployments you can record.

<Screenshot src="/img/integration-testing/console/cluster-deployments.webp" alt="A connected cluster's page in the Keploy Console: status, last heartbeat, ingress URL, and its deployments with Record and Replay buttons" />

## Change a setting later

```bash
keploy k8s values
```

This prints the settings you can change on the installed proxy, each with the exact command that changes it and the one that undoes it. To issue a new access key and restart the proxy with it, run `keploy k8s connect --rotate-key`.

In the Console, org admins see **Helm Command** on the cluster's page. It shows the command to upgrade or reconnect the installed proxy, and can regenerate the access key. A new key stops the old one working until you run the command again with it.

## Related

- [Helm values reference](/integration-testing/helm-values/)
- [DaemonSet architecture and auto-replay environments](/running-keploy/k8s-proxy-daemonset-architecture/)
- [GitOps with Flux](/keploy-cloud/gitops-flux/)
