---
id: how-keploy-works
title: How Keploy works
sidebar_label: Architecture
description: "How Keploy works: the CLI, the agent, eBPF and user-space hooks, the proxy and DNS server, the keploy folder, and what goes to Keploy's cloud."
tags:
  - explanation
  - replay-test-case
  - replay-guide
  - record-guide
  - record-test-case
keywords:
  - eBPF-based testing
  - production behavior replay
  - dependency virtualization
  - continuous validation
  - production sandbox
  - infrastructure mocking
  - migration regression testing
  - legacy application testing
---

import {ArchitectureDiagram, RecordToCIDiagram} from '@site/src/components/KeployDiagrams';

Keploy captures your app's traffic at the socket level, with eBPF on Linux and in user space on macOS and Windows. `keploy record` saves each incoming request as a test case and each outgoing call (database queries, API calls, message queues) as a mock. `keploy test` replays the requests against your app, answers its outgoing calls from the mocks, and compares the responses to catch regressions. Your app's code doesn't change.

:::tip Ready to try it?

[Record and replay your app](/docs/server/install/) in about five minutes: install the CLI, record a few requests, and replay them as tests.

:::

## Components

<ArchitectureDiagram />

| Component            | What it does                                                                                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **keploy CLI**       | Runs `record`, `test` and `status`. Starts your app and the Keploy agent, reads and writes the `keploy/` folder, and compares responses.                                                                 |
| **Keploy agent**     | A separate process the CLI starts and stops, controlled over a local HTTP port on 127.0.0.1. It loads the hooks and runs the proxy (port 16789) and a DNS server (port 26789).                           |
| **Hooks**            | On Linux, eBPF programs in the kernel. On macOS, a shim library loaded into your app's process; on Windows, user-space hooks. They capture incoming requests and send outgoing connections to the proxy. |
| **Proxy**            | A transparent proxy for your app's outgoing calls. When recording, it passes them to the real dependency and saves them as mocks. When testing, it answers them from the mocks.                          |
| **`keploy/` folder** | Test cases (`tests/*.yaml`), mocks (`mocks.yaml`), reports (`reports/`) and settings (`keploy.yml` next to it).                                                                                          |
| **Kubernetes**       | On a cluster, the `k8s-proxy` runs the agent as a DaemonSet or a sidecar. See [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/).                                                |

### Hooks

- **Incoming:** capture each HTTP request your app receives and its response, and save them as a test case.
- **Outgoing:** redirect TCP (and some UDP) connections to the proxy. Your app doesn't notice.
- Keploy also takes over DNS resolution for your app while it runs, so a wrong host name in your app's config can fail in ways it wouldn't without Keploy.

### Proxy

The proxy detects each connection's protocol and uses the matching [integration package](https://github.com/keploy/keploy/tree/main/pkg/agent/proxy/integrations) to turn the bytes into readable YAML.

- **Unknown protocols:** recorded as base64 and matched approximately during replay. They usually don't replay as reliably as known ones.
- **TLS:** for HTTPS and TLS database connections, Keploy places its own certificate between your app and the dependency. How it gets your app to trust it depends on the language and runtime. Apps that pin their own certificates need extra setup.

## Record, step by step

1. `keploy record -c "<command>"` starts the agent, then starts your app with the hooks attached.
2. A client sends a request. The hooks capture it; your app handles it and calls its dependencies through the proxy, which records each call.
3. The response goes back to the client, and Keploy saves the request and response as a test case in `keploy/test-set-N/tests/`, with the calls in `mocks.yaml`.
4. When you stop recording (Ctrl+C or `--record-timer`), Keploy replays the new test set once to find fields that change on every run, such as timestamps and IDs, and marks them as noise. On a passing run it uploads the mocks to the mock registry, pins their hash in the set's `config.yaml`, uploads the report and prints its link. Skip this replay with `--disableAutoReplay`.

## Test, step by step

1. `keploy test -c "<command>"` starts the agent and your app, and waits `--delay` seconds (5 by default) or for `--health-url` to answer.
2. Keploy sends each recorded request to your app.
3. Your app's outgoing calls go to the proxy, which finds the matching mock and answers with the recorded response. No database or other service needs to run.
4. Keploy compares your app's response with the recorded one, ignoring noise fields, and marks the test passed or failed.
5. It prints a summary, writes a report to `keploy/reports/`, and ends with a NEXT block (`keploy status` prints it again).

## From your machine to CI

<RecordToCIDiagram />

## What stays local and what goes to Keploy {#what-stays-on-your-machine}

Observed with CLI 3.9.31, signed in to a free account:

| Data                        | Where it goes                                                                                                                                                                                      |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test cases (`tests/*.yaml`) | Your project folder. You commit them.                                                                                                                                                              |
| Mocks (`mocks.yaml`)        | Your project folder, ignored by git through `keploy/.gitignore`. After a passing replay, also uploaded to the Keploy mock registry, which is where CI downloads them from (with `KEPLOY_API_KEY`). |
| Test reports                | `keploy/reports/` locally. The replay that `keploy record` runs when you stop it also uploads the report and prints a link to it on app.keploy.io.                                                 |
| Usage counts                | Tests run and mocks used, sent to Keploy for your plan's usage.                                                                                                                                    |
| Sign-in                     | Your session and API key are stored in `~/.keploy/`.                                                                                                                                               |
| Install                     | The install script sends an install event: an installation ID, OS, architecture, Keploy version, whether it runs in CI, and in CI the repository name.                                             |

For how Keploy stores and protects this data, see [Security](/docs/keploy-explained/keploy-security/) and [Privacy](/docs/keploy-explained/keploy-privacy/).

## Related

- [Introduction](/docs/keploy-explained/introduction/): what Keploy records and replays.
- [Why Keploy?](/docs/keploy-explained/why-keploy/): how it compares, and when it isn't a fit.
- [How Keploy uses AI models](/docs/keploy-explained/ai-models/): the AI layer.
