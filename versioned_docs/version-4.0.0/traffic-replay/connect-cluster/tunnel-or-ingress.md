---
id: tunnel-or-ingress
title: Tunnel or ingress URL
sidebar_label: Tunnel or ingress URL
description: "Connect k8s-proxy to Keploy over the outbound Keploy tunnel (the default, no inbound route needed) or expose it at an ingress URL."
keywords:
  - keploy tunnel
  - ingress url
  - k8s-proxy networking
interface_switch: true
---

The Keploy Console and CI talk to your cluster through k8s-proxy. That traffic reaches it one of two ways: over a **tunnel** the proxy opens to Keploy, or at an **ingress URL** you expose.

|                | Keploy tunnel (default)                                     | Ingress URL                                                                                                                    |
| -------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| How            | The proxy dials out to Keploy and keeps the connection open | You expose the proxy at a URL, through an Ingress, a load balancer or a NodePort                                               |
| Inbound access | None                                                        | The URL must be reachable from the browsers and CI that use it                                                                 |
| Cluster needs  | Outbound HTTPS to `api.keploy.io`                           | The URL, and outbound HTTPS to `api.keploy.io`                                                                                 |
| Pick it when   | Almost always, and for every first install                  | You run [self-hosted](/traffic-replay/connect-cluster/#choose-where-the-data-lives), or you'd rather expose the proxy yourself |

<CLI>

## From the CLI

`keploy k8s connect` always uses the Keploy tunnel. For an ingress URL, connect the cluster from the Console instead (switch this page to **Console**).

</CLI>

<Console>

## From the Console

In **Connect New Cluster**, open **Advanced settings** and find **How should Keploy reach this cluster?**:

- **Keploy tunnel**: the agent dials out, and needs no inbound access. This is the default.
- **Ingress URL**: you expose the agent at a URL, and your browser reaches it there directly. Enter it in **Ingress URL**, for example `https://keploy-agent.example.com`. **Connect to Cluster** stays disabled until you do.

<Screenshot src="/img/traffic-replay/console/connect-ingress-url.webp" alt="How should Keploy reach this cluster? set to Ingress URL, with the Ingress URL field below it" width="560" />

With **Deployment Type** set to **Self-hosted**, only **Ingress URL** is available: a self-hosted proxy has no tunnel.

</Console>

## The Helm values behind it

| Choice        | Helm values                                                |
| ------------- | ---------------------------------------------------------- |
| Keploy tunnel | `--set keploy.tunnel.enabled=true`                         |
| Ingress URL   | `--set keploy.ingressUrl=https://keploy-agent.example.com` |

To have the chart create the Ingress for you, set `ingress.enabled=true` with `ingress.hosts` and `ingress.tls`, or use `gateway.enabled=true` for a Gateway API route. To expose the proxy without an Ingress, set `service.type` to `LoadBalancer` or `NodePort`. See [Helm values](/traffic-replay/helm-values/#exposure).

## See which one a cluster uses

The cluster's page in the Console has an **Ingress URL** card. It shows the URL, or **Keploy tunnel**.

## Troubleshooting

- **The cluster never connects over the tunnel.** The cluster can't reach `api.keploy.io` over HTTPS. Check its egress rules, proxies and NetworkPolicies for the `keploy` namespace.
- **The Console can't load a cluster that uses an ingress URL.** With an ingress URL, your browser talks to the proxy directly. Open the ingress URL from your browser: it must resolve and serve a valid certificate from where you are, not only from inside the cluster.
- **The chart refuses to install with self-hosted and the tunnel.** That combination isn't supported. Use an ingress URL for self-hosted.
