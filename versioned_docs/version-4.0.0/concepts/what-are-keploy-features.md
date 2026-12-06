---
id: what-are-keploy-features
title: Keploy Features
sidebar_label: Key features
description: Keploy features include automatic test generation from real traffic, production-like sandboxes, dependency (service) virtualization, AI-powered flaky test elimination, infrastructure mocking, legacy application testing, migration regression testing, continuous validation, and CI/CD integration — all without code changes.
tags:
  - explanation
  - keploy features
  - features
  - record replay test
  - mock mutations
keywords:
  - test cases
  - dependency virtualization
  - service virtualization
  - production sandbox
  - infrastructure mocking
  - flaky test elimination
  - legacy application testing
  - migration regression testing
  - continuous validation
  - production behavior replay
  - AI-driven testing
  - release confidence
  - keploy features
  - features
  - record replay test
  - mock mutations
---

import {FlowDiagram, NoiseDiagram, CoverageDiagram, RecordToCIDiagram, KubernetesDiagram} from '@site/src/components/KeployDiagrams';

Keploy turns the traffic your app already handles into tests, and the calls your app makes into mocks. The features below cover the three things that make that useful: capturing real behaviour without touching your code, trusting the results, and reusing them everywhere you test.

:::tip Ready to try it?

[Record and replay your app](/docs/server/install/) in about five minutes: install the CLI, record a few requests, and replay them as tests.

:::

| Feature                                                      | What you get                                                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| [No code changes](#no-code-changes)                          | Keploy hooks your app from outside: no SDK, no annotations, no test code to write.           |
| [Multi-step flows, with every dependency](#multi-step-flows) | Real request sequences become tests; the database and API calls your app makes become mocks. |
| [Live traffic from Kubernetes](#kubernetes)                  | Record a deployment in your cluster and replay it anywhere.                                  |
| [Noise detection](#noise-detection)                          | Timestamps and generated IDs are learned and ignored, so tests don't flake.                  |
| [Time freezing](#time-freezing)                              | Tokens and time-based values recorded yesterday still pass today.                            |
| [Fewer duplicate tests](#deduplication)                      | Keploy keeps a few tests per request shape instead of thousands.                             |
| [Same mocks everywhere](#same-mocks-everywhere)              | Your machine, a teammate's and CI replay against the same pinned mocks.                      |
| [Combined coverage](#combined-coverage)                      | See what Keploy's tests cover, merged with your unit tests.                                  |
| [Mocks you can edit](#mocks-you-can-edit)                    | Change recorded data, or write a mock by hand.                                               |
| [Works with coding agents](#coding-agents)                   | Every run ends with a NEXT block an agent can act on.                                        |

## Capture real behaviour

### No code changes {#no-code-changes}

Most test tools ask you to change your app: add an SDK, wrap clients, write fixtures. Keploy doesn't. It hooks your app at the network layer, with eBPF on Linux and in user space on macOS and Windows, so you run your app exactly as you do today and Keploy sees every request it serves and every call it makes.

On Linux and with Docker this works for any language. Natively on macOS and Windows it covers Go, Node.js, Python and Java apps. See [Architecture](/docs/keploy-explained/how-keploy-works/) for how the hooks and proxy fit together.

### Multi-step flows, with every dependency {#multi-step-flows}

Real bugs live in sequences: log in, create something, read it back. Hand-written mocks rarely capture that order, and data dumps go stale. Keploy records the flow as it happens. Each request you send becomes a test case, and each call your app makes to answer it (a database query, a call to Twilio, Stripe or another service) becomes a mock, including writes. [Platform requirements](/docs/concepts/platform-requirements/) lists which protocols replay on each platform. On replay the calls are answered in the same order, so a read after a write returns what was written, with no database running.

<FlowDiagram />

<details>
<summary>When a value flows from one request into the next</summary>

A token or an ID that one response returns and a later request sends changes on every run. `keploy templatize` finds those values and replaces them with templates, so the later request sends whatever the app returned this time. See [Templatize tests](/docs/running-keploy/keploy-templatize/).

</details>

### Live traffic from Kubernetes {#kubernetes}

Production-like traffic is the best source of tests. With the Keploy K8s proxy you record a deployment's live traffic inside your cluster, from the dashboard or with `keploy k8s record`, and replay the tests locally, in CI or back in the cluster.

<KubernetesDiagram />

See [Traffic Replay](/docs/traffic-replay/overview/) for the setup, and [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/) for the capture modes.

## Trust the results

### Noise detection {#noise-detection}

A test that fails because a timestamp moved teaches you to ignore failures. Right after `keploy record` stops, Keploy replays what it just recorded once. Fields whose values differ between the two runs, such as `createdAt` or a request ID, are saved as noise in the test case. Later runs ignore those fields and compare everything else, so a real change still fails the test.

<NoiseDiagram />

<details>
<summary>Mark fields as noise yourself</summary>

Add rules for all test sets, or for one test set, under `test.globalNoise` in `keploy.yml`. See [Configuration file](/docs/running-keploy/configuration-file/#ignore-noisy-fields).

</details>

### Time freezing {#time-freezing}

A JWT recorded yesterday is expired today, so the replayed request is refused. Time freezing replays each test with the app's clock set to the moment it was recorded, so tokens, expiries and other time-based values behave as they did during recording. In Traffic Replay it's on by default, on every plan: see [Time freezing in Traffic Replay](/docs/traffic-replay/auto-replay/time-freezing/). For the `keploy` CLI on your machine, see [Time freezing (local CLI)](/docs/keploy-cloud/time-freezing/).

### Fewer duplicate tests {#deduplication}

Recording real traffic for an hour can produce thousands of near-identical requests. With static deduplication on, Keploy keeps up to three test cases for requests with the same shape (`dedup.keep` in `keploy.yml`). It's on by default for a Kubernetes recording, and off by default for `keploy record`: turn it on there with `--static-dedup`. Dynamic deduplication can drop tests that add no new code coverage. See [Deduplication](/docs/keploy-cloud/deduplication/) and [Static deduplication](/docs/keploy-cloud/static-deduplication/) for setup and current platform limits.

## Reuse it everywhere

### Same mocks everywhere {#same-mocks-everywhere}

A test is only useful if it runs the same way for everyone. When a replay passes, Keploy uploads the test set's mocks to your Keploy account and pins them by hash in the set's `config.yaml`. You commit the tests and `config.yaml`; a teammate's machine or a CI job downloads the exact same mocks by that hash. No shared database, no data dump.

<RecordToCIDiagram />

See [Run Keploy in CI](/docs/ci-cd/overview/) for tests recorded on your machine, [Run on every pull request](/docs/traffic-replay/run-in-ci/) for tests recorded from Kubernetes, and [Mock Registry](/docs/keploy-cloud/mock-registry/).

### Combined coverage {#combined-coverage}

Keploy's tests exercise your app through its API, so they reach code your unit tests often miss. Run `keploy test` against an app built with coverage on, and merge the result with your unit-test coverage in one report: `go tool covdata` for Go, `nyc` for JavaScript, `coverage combine --append` for Python.

<CoverageDiagram />

See [Test coverage](/docs/quickstart/code-coverage/) for each language.

### Mocks you can edit {#mocks-you-can-edit}

Recorded data isn't frozen. Edit a test case or a mock in the dashboard or in the YAML, delete tests that no longer apply, or write an HTTP mock by hand for a call you can't record. See [Edit test cases and mocks](/docs/developer/edit-test-data/) and [Custom HTTP mocks](/docs/running-keploy/custom-mocks/).

### Works with coding agents {#coding-agents}

Every `keploy record`, `keploy test` and `keploy status` ends with a NEXT block: where your tests stand, what to ask you, and the next command to run. Coding agents read it and continue the loop. Connect your agent with `keploy mcp-install`. See [Use with AI agents](/docs/running-keploy/use-with-ai-agents/).

## Related

- [Introduction](/docs/keploy-explained/introduction/): what Keploy records and replays.
- [Architecture](/docs/keploy-explained/how-keploy-works/): the CLI, the agent and what leaves your machine.
- [Record and replay your app](/docs/server/install/): try it on a sample app.
