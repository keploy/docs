---
id: self-hosted
title: Self-hosted install
sidebar_label: Self-hosted
pagination_label: Self-hosted install
description: "Keep Keploy's test data in your own network: a self-hosted k8s-proxy on Kubernetes or Linux VMs with your database and object storage, and how the Console and CLI reach it."
keywords:
  - self-hosted keploy
  - k8s-proxy helm
  - object storage
  - enterprise
---

By default, tests, mocks and reports are stored in [Keploy Cloud](/traffic-replay/connect-cluster/#choose-where-the-data-lives). A **self-hosted** install keeps them in your network: the proxy stores metadata in a database you run and recordings in your object storage. The Keploy Console (in your browser) and CI talk to the proxy directly.

**What still goes to the configured API server.** The proxy sends four things to `keploy.apiServerUrl` (`https://api.keploy.io` by default, or your own self-hosted API server when configured):

- Its sign-in and heartbeats.
- Usage metering for each recording and replay: namespace, deployment, pod and node names, test and mock counts, resource use, and the recorded endpoint paths (URL paths and gRPC method names, no bodies).
- A daily bug summary (bug counts and unsalted hash keys of pull requests, no test data). To turn the summary off, set `bugSummary.enabled=false` in the chart.

:::note Enterprise plan
Self-hosted needs Enterprise or an Enterprise Trial ([Enterprise plan](/traffic-replay/plans/#enterprise)). [Book a call](https://calendar.app.google/cXVaj6hbMUjvmrnt9) and we set it up with you. If your Enterprise Trial ends, your cluster keeps running and recording. Replay needs Enterprise.
:::

|                          | Keploy Cloud (default)               | Self-hosted                                                                                                                                          |
| ------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests, mocks, reports    | In Keploy Cloud                      | In your database and object storage                                                                                                                  |
| Reaching the cluster     | Keploy tunnel or ingress URL         | Ingress URL only                                                                                                                                     |
| Install with             | `keploy k8s connect`, `keploy vm install`, or the Console | Helm command (Kubernetes) or `keploy vm install --self-hosted` (Linux VMs)                                                                             |
| What leaves your network | Recorded test data                   | Sign-in, heartbeats, usage metering, and a daily bug summary (unless `bugSummary.enabled=false`), all sent to `keploy.apiServerUrl` (see list above) |

## Set it up in the Console

Install it with the Helm command from the Console, not with `keploy k8s connect`.

1. On **Clusters**, click **Connect New Cluster** and open **Advanced settings**.
2. Set **Deployment Type** to **Self-hosted**.
3. Enter the **Ingress URL** the proxy will be reachable at. A self-hosted proxy has no tunnel.
4. Pick the **Metadata Backend**: MongoDB (the default) or MySQL, with its DSN.
5. Click **Connect to Cluster** and run the command it copies. Every value a self-hosted install takes is below.

## The Helm command

```bash
helm upgrade --install k8s-proxy oci://docker.io/keploy/k8s-proxy-chart \
  --version CHART_VERSION --namespace keploy --create-namespace \
  --set selfHosted=true \
  --set keploy.accessKey=ACCESS_KEY \
  --set keploy.clusterName=CLUSTER_NAME \
  --set keploy.ingressUrl=https://keploy-proxy.internal.example.com \
  --set proxy.metadataBackend=sql \
  --set proxy.sql.existingSecret=keploy-sql \
  --set installMongoDB=false --set mongodb.enabled=false \
  --set objectStorage.provider=s3 \
  --set objectStorage.bucketName=keploy-recordings \
  --set objectStorage.region=us-east-1 \
  --set objectStorage.accessKey=STORAGE_ACCESS_KEY_ID \
  --set objectStorage.secretKey=STORAGE_SECRET_KEY
```

Replace `CHART_VERSION` with the k8s-proxy chart version, `ACCESS_KEY` with the cluster's access key from the Keploy Console, `CLUSTER_NAME` with the cluster's name in Keploy, `STORAGE_ACCESS_KEY_ID` with your object storage's access key ID and `STORAGE_SECRET_KEY` with your object storage's secret key.

| Part           | Values                                                           | Notes                                                                                                                                    |
| -------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Metadata**   | `proxy.metadataBackend=sql`, `proxy.sql.existingSecret`          | MySQL, RDS or TiDB. Give the DSN through a Secret (key `sql-dsn`), not in `proxy.sql.dsn`. The default backend is a bundled MongoDB.     |
| **Recordings** | `objectStorage.provider`, `bucketName`, `accessKey`, `secretKey` | `s3`, `gcs`, `azure` or `minio` (any S3-compatible store). Add `objectStorage.endpoint` for a store other than AWS.                      |
| **Ingress**    | `keploy.ingressUrl`                                              | Required: on a self-hosted install it's the only way in. The chart refuses `selfHosted=true` together with `keploy.tunnel.enabled=true`. |
| **Encryption** | `encryption=true` (default)                                      | Recorded secrets are encrypted with a key the chart creates and manages.                                                                 |

With `objectStorage.provider=minio` and no endpoint, the chart deploys a bundled store. That's fine for a trial.

:::tip Keep the access key out of your values file
For GitOps (Argo CD, Flux), create a Secret yourself and point the chart at it with `keploy.existingSecret=<secret-name>`. The key name defaults to `access-key`; change it with `keploy.existingSecretKey`.
:::

## Self-hosted on Linux VMs

Linux VMs run the exact same `k8s-proxy` and `keploy-agent` binaries as Kubernetes without a cluster. Pass `--self-hosted` together with your MySQL DSN, S3-compatible object storage (such as AWS S3, MinIO, or local SeaweedFS), public HTTPS URL, and Console CORS origin to `keploy vm install`:

```bash
# Write secrets into mode-0600 files so they never sit in shell history:
#   /tmp/sql.dsn  (e.g. keploy:<PASS>@tcp(127.0.0.1:3306)/keploy?parseTime=true)
#   /tmp/s3.ak    (S3 access key)
#   /tmp/s3.sk    (S3 secret key)

sudo keploy vm install \
  --self-hosted \
  --with-replay \
  --cluster-name my-selfhosted-vm \
  --fleet prod \
  --unit my-app.service \
  --allow-restart \
  --public-base-url https://vm-cp.internal.example.com \
  --cors-origin https://app.keploy.io \
  --sql-dsn-file /tmp/sql.dsn \
  --s3-endpoint 127.0.0.1:8333 \
  --s3-bucket keploy-mocks \
  --s3-access-key-file /tmp/s3.ak \
  --s3-secret-key-file /tmp/s3.sk

sudo rm -f /tmp/sql.dsn /tmp/s3.ak /tmp/s3.sk
```

What `keploy vm install --self-hosted` configures:

- Sets `SELF_HOSTED=true`, `KEPLOY_VM_PUBLIC_BASE_URL`, and `KEPLOY_VM_CORS_ORIGIN` in `/etc/keploy-cp/cp.env` and keeps the outbound Keploy Cloud tunnel disabled (`--access-key` is optional).
- Writes database and object-storage credentials to root-owned mode-`0600` `/etc/keploy-cp/self-hosted-storage.env` and mounts it via the systemd drop-in `/etc/systemd/system/keploy-cp.service.d/20-self-hosted.conf`.
- Runs `/usr/bin/k8s-proxy migrate-sql` automatically before starting `keploy-cp.service`.
- Enables credentialed CORS (`Access-Control-Allow-Credentials: true`) strictly for the explicit `--cors-origin` origin (wildcard `*` is rejected).

See the [Linux VM live record and replay reference](/traffic-replay/connect-cluster/linux-vm/) for two-VM replay setup, upgrades, and troubleshooting.

## Point the CLI at it

The CLI reaches a self-hosted cluster through its proxy, not through Keploy Cloud. Wherever you run `keploy cloud` commands, CI included:

```bash
export KEPLOY_K8S_PROXY_URL=https://keploy-proxy.internal.example.com
```

- Or pass `--k8s-proxy-url` on each command.
- If the proxy uses a self-signed certificate, also set `KEPLOY_TLS_SKIP_VERIFY=true`.

On your own machine, you can sign in once instead:

```bash
keploy login --k8s-proxy-url https://keploy-proxy.internal.example.com --api-key API_KEY
```

Replace `API_KEY` with your Keploy API key.

Keploy checks the key at that proxy and saves the key and the URL in `~/.keploy/cred.yaml` (readable only by you), so later commands need neither `KEPLOY_API_KEY` nor `KEPLOY_K8S_PROXY_URL`. In CI, set both variables instead.

## Related

- [Linux VM live record and replay](/traffic-replay/connect-cluster/linux-vm/): two-binary Linux VM architecture, standalone install, and troubleshooting.
- [Tunnel or ingress URL](/traffic-replay/connect-cluster/tunnel-or-ingress/): exposing the proxy.
- [Helm values](/traffic-replay/helm-values/): every value, with its default.
- [GitOps with Flux](/keploy-cloud/gitops-flux/) and [Argo CD](/keploy-cloud/gitops-argocd/).
