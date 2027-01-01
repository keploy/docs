---
id: plans
title: Plans and sign-up
description: Traffic Replay works on every Keploy plan, including the free Playground plan. Sign up, connect a cluster from the Console, and see where your usage stands.
keywords:
  - keploy plans
  - free plan
  - free trial
  - kubernetes
  - sign up
---

Traffic Replay is on every Keploy plan, including the free **Playground** plan. Connecting a cluster, recording, auto-replay, replays in CI and branch reviews are on each, with your tests kept in Keploy Cloud. What differs is how much you can replay, and the Enterprise plan adds self-hosting.

## Sign up

1. Sign in at [app.keploy.io](https://app.keploy.io).
2. Connect a cluster: **Clusters** → **Connect New Cluster**, or `keploy k8s connect` from the terminal. The [Quickstart](/traffic-replay/quickstart/kubernetes/) walks through both.

There's no plan to request first and no sales call needed.

## What differs between plans

| Plan                   | Replay usage                                                                             |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| Playground (free)      | 10,000 tests run plus mocks used a month                                                 |
| Pro Trial              | Up to an allowance that lasts until the trial's expiry date. It doesn't renew each month |
| Enterprise Trial       | No limit                                                                                 |
| Pro, Scale, Enterprise | Metered or unlimited, by plan                                                            |

- Usage counts the tests a replay runs and the mocks it uses. The limit applies to replays run with an API key or a cluster's key: `keploy cloud replay` in CI, any `keploy cloud replay --trigger`, and the Console's **Replay** button, which is disabled once you're over it. A `keploy cloud replay` you run on your own machine after signing in with `keploy k8s login` isn't counted. Auto-replay in your cluster keeps running.
- On Playground, Keploy refuses replay downloads from an outdated CLI or k8s-proxy. If a replay or auto-replay downloads nothing, upgrade both.
- **Usage**, in the Console's **Integration Tests** menu, shows this month's usage. Plans and prices are under **Billing & Plans**, in the Console's **Support** menu.

## Enterprise

On top of everything above, the Enterprise plan includes:

- **Self-hosted.** k8s-proxy keeps your tests, mocks, reports, branches and reviews in your own database (MongoDB or MySQL) and object storage (S3, GCS, Azure or MinIO), so your tests, mocks and reports stay in your network. The proxy still sends its configured API server (`keploy.apiServerUrl`, `https://api.keploy.io` by default or your own self-hosted API server) its sign-in, heartbeats, always-on usage metering (namespace, deployment, pod and node names, test and mock counts, resource use, recorded endpoint paths `endpointKeys`, and recorder `failureReason` text, sanitized on ingest), app directory metadata, token authorization and review lookups, and a daily bug summary; see [Self-hosted](/traffic-replay/connect-cluster/self-hosted/) and [What is sent to Keploy](/traffic-replay/connect-cluster/what-is-sent-to-keploy/). You still sign in to the Keploy Console at app.keploy.io; your browser and CI reach the proxy at its ingress. See [How it works](/traffic-replay/how-it-works/?deployment=self-hosted) and [Connect a cluster](/traffic-replay/connect-cluster/#choose-where-the-data-lives).

To set up Enterprise or talk to us about a plan, [book a call](https://calendar.app.google/cXVaj6hbMUjvmrnt9).
