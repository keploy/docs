---
id: self-hosted
title: Self-hosted install
sidebar_label: Self-hosted
pagination_label: Self-hosted install
description: "Keep Keploy's test data in your own network: a self-hosted k8s-proxy with your database and object storage, the Helm values it needs, and how the CLI reaches it."
keywords:
  - self-hosted keploy
  - k8s-proxy helm
  - object storage
  - enterprise
---

By default, tests, mocks and reports are stored in [Keploy Cloud](/traffic-replay/connect-cluster/#choose-where-the-data-lives). A **self-hosted** install keeps them in your network: the proxy stores metadata in a database you run and recordings in your object storage. The Keploy Console (in your browser) and CI talk to the proxy directly.

**What still goes to Keploy.** The proxy sends four things: its sign-in, its heartbeats, usage metering for each recording and replay (namespace, deployment, pod and node names, test and mock counts, resource use, and the recorded endpoint paths: URL paths and gRPC method names, no bodies), and a daily bug summary (bug counts and unsalted hash keys of pull requests, no test data). To turn the summary off, set `bugSummary.enabled=false` in the chart.

:::note Enterprise plan
Self-hosted is part of the [Enterprise plan](/traffic-replay/plans/#enterprise). [Talk to us](https://calendar.app.google/cXVaj6hbMUjvmrnt9) to set it up.
:::

|                          | Keploy Cloud (default)               | Self-hosted                                                                                                                                                                                                                                                                                                      |
| ------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests, mocks, reports    | In Keploy Cloud                      | In your database and object storage                                                                                                                                                                                                                                                                              |
| Reaching the cluster     | Keploy tunnel or ingress URL         | Ingress URL only                                                                                                                                                                                                                                                                                                 |
| Install with             | `keploy k8s connect`, or the Console | The Console's Helm command                                                                                                                                                                                                                                                                                       |
| What leaves your network | Recorded test data                   | The proxy's sign-in and heartbeats, usage metering for each recording and replay (namespace, deployment, pod and node names, test and mock counts, resource use, and the recorded endpoint paths: URL paths and gRPC method names, no bodies), and a daily bug summary unless you set `bugSummary.enabled=false` |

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

## Point the CLI at it

The CLI reaches a self-hosted cluster through its proxy, not through Keploy Cloud. Wherever you run `keploy cloud` commands, CI included:

```bash
export KEPLOY_K8S_PROXY_URL=https://keploy-proxy.internal.example.com
```

- Or pass `--k8s-proxy-url` on each command.
- If the proxy uses a self-signed certificate, also set `KEPLOY_TLS_SKIP_VERIFY=true`.

On your own machine, you can sign in once instead:

```bash
keploy login --k8s-proxy-url https://keploy-proxy.internal.example.com --api-key <YOUR_API_KEY>
```

Keploy checks the key at that proxy and saves the key and the URL in `~/.keploy/cred.yaml` (readable only by you), so later commands need neither `KEPLOY_API_KEY` nor `KEPLOY_K8S_PROXY_URL`. In CI, set both variables instead.

## Related

- [Tunnel or ingress URL](/traffic-replay/connect-cluster/tunnel-or-ingress/): exposing the proxy.
- [Helm values](/traffic-replay/helm-values/): every value, with its default.
- [GitOps with Flux](/keploy-cloud/gitops-flux/) and [Argo CD](/keploy-cloud/gitops-argocd/).
