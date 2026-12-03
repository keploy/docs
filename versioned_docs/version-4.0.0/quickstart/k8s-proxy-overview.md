---
id: k8s-proxy-overview
title: Keploy K8s Proxy
sidebar_label: "K8s Proxy overview"
description: What the Keploy K8s proxy is, how it captures live traffic in your cluster, the DaemonSet and Sidecar capture modes, where your data is stored, and how to set it up.
tags:
  - K8s
  - Microservices
  - overview
keywords:
  - keploy k8s proxy
  - kubernetes record replay
  - keploy daemonset
  - keploy sidecar
  - keploy k8s setup
  - keploy k8s connect
  - self-hosted keploy
---

import ProductTier from '@site/src/components/ProductTier';
import {KubernetesDiagram} from '@site/src/components/KeployDiagrams';

<ProductTier tiers="Enterprise" offerings="Self-Hosted, Dedicated" />

The Keploy K8s proxy records live traffic from services running in your Kubernetes cluster and turns it into tests and mocks, with no code changes. You install it once per cluster with Helm or the Keploy CLI, then start and stop recordings from the dashboard or the CLI.

## How it works

<KubernetesDiagram />

- The `k8s-proxy` Deployment runs in the `keploy` namespace. It serves the API that the dashboard and the CLI call to start and stop recordings and replays.
- When you start a recording for a deployment, its pods restart once with capture on. Keploy records each incoming request and response as a test, and each outgoing call (databases, queues, other services) as a mock.
- When you stop the recording, Keploy auto-replays the new tests to check them.

## Capture modes

The proxy captures traffic in one of two modes. Both use the same dashboard, CLI commands and API.

|                 | DaemonSet mode                                                             | Sidecar mode                                                             |
| --------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| How it captures | One agent pod per node captures traffic with eBPF                          | An admission webhook injects a Keploy agent container into recorded pods |
| Your pod spec   | Unchanged                                                                  | An agent container is added to recorded pods                             |
| Default for     | `keploy k8s connect` (`--mode daemonset`)                                  | The Helm chart (`daemonset.enabled=false`)                               |
| Needs           | Privileged agent pods in the `keploy` namespace; Linux 5.10+ (arm64: 6.4+) | Linux 5.10+ nodes                                                        |
| Pick it when    | You want no sidecars and no pod spec changes                               | Your cluster does not allow privileged node agents                       |

To switch an installed cluster, run `keploy k8s connect --mode sidecar --confirm` (or `--mode daemonset`). For the details, see [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/).

## Where your data lives

The chart's `selfHosted` value decides where tests, mocks and reports are stored:

| `selfHosted`      | What runs in your cluster                                                | Where tests, mocks and reports are stored                                                                                      |
| ----------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `false` (default) | The `k8s-proxy` pod (plus the node agents in DaemonSet mode)             | Keploy cloud (`api.keploy.io`)                                                                                                 |
| `true`            | The proxy, plus a metadata database (MongoDB, or SQL) and object storage | In your cluster: test cases, reports and schemas in the database, mocks in object storage. Keploy cloud gets only a heartbeat. |

In the dashboard, this is the **Deployment Type** choice when you connect a cluster: **SaaS** or **Self-hosted**. A self-hosted cluster must be reachable at an ingress URL. A SaaS cluster can use the Keploy tunnel instead, so it needs no inbound access.

## Set it up

Pick one:

- **From the CLI.** `keploy k8s setup` connects the cluster and records a service in one guided command. It is also the command to hand a coding agent. `keploy k8s connect` only installs the proxy and waits until it is connected. Both install DaemonSet mode by default.
- **From the dashboard.** Open **Clusters**, click **Connect New Cluster**, and run the Helm command it gives you. The Helm chart installs Sidecar mode unless you enable DaemonSet mode.

The [K8s Record Replay quickstart](/docs/quickstart/k8s-proxy/) walks through both on a local kind cluster.

## What you can do next

- **Record live traffic** from any deployment, from the dashboard or with `keploy k8s record start --app <namespace>.<deployment> --confirm`.

  <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/keploy_live_capturing.png" alt="Keploy dashboard recording live traffic from the apigateway deployment" width="100%" style={{ borderRadius: '5px' }}/>

- **Auto-replay** each recording when it stops, in the source cluster, a separate replay cluster or on a Docker host. See [Auto-replay](/docs/developer/auto-replay/).
- **Replay on demand** on your machine or in CI with `keploy cloud replay`. See [Run a manual replay](/docs/developer/manual-replay/) and [Replay in CI](/docs/developer/ci/).
- **Change test data on branches** and review the changes before they reach `main`, like code. See [Developer Workflow](/docs/quickstart/k8s-proxy-developer-workflow/).
- **Hand the loop to a coding agent** through the Keploy MCP server. See [Developer + LLM Workflow](/docs/quickstart/k8s-proxy-llm-workflow/).
- **Generate more tests with AI** from recorded traffic.

  <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/k8s-proxy/keploy_recording_dashboard.png" alt="Recording page in the Keploy dashboard with the Use AI for Tests button" width="100%" style={{ borderRadius: '5px' }}/>

## Pages in this section

- [K8s Record Replay](/docs/quickstart/k8s-proxy/): install the proxy on a local kind cluster and record a sample app.
- [Developer Workflow](/docs/quickstart/k8s-proxy-developer-workflow/): edit test data on branches and gate pull requests in CI.
- [LLM Workflow](/docs/quickstart/k8s-proxy-llm-workflow/): run the developer workflow through a coding agent.
- [LLM Workflow (Smart Tests)](/docs/keploy-cloud/smart-set-agent/): the agent workflow for smart test sets.
- [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/): how capture works in each mode.
- [Replay environments](/docs/running-keploy/k8s-proxy-daemonset-architecture/): where auto-replay runs.
- [Developer guide](/docs/developer/overview/): day-to-day tasks once your cluster is connected.
