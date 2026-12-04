---
id: what-is-keploy
title: What is Keploy?
sidebar_label: Introduction to Keploy
description: "Keploy Integration Testing records the requests your app serves and the calls it makes, then replays them as tests with those calls mocked. No code changes."
tags:
  - explanation
  - introduction
  - features
  - what is keploy
keywords:
  - API test generation
  - eBPF-based testing
  - dependency virtualization
  - service virtualization
  - production sandbox
  - legacy application testing
  - migration regression testing
  - continuous validation
  - infrastructure mocking
  - flaky test elimination
  - AI-driven testing
  - production behavior replay
  - release confidence
  - Junit
  - PyTest
  - GoTest
  - Jest
  - Backend Testing
  - API Tests
  - AI Generated Tests
---

import {RecordDiagram, ReplayDiagram, RecordToCIDiagram} from '@site/src/components/KeployDiagrams';
import NextSteps from '@site/src/components/NextSteps';

Keploy Integration Testing turns real API traffic into tests. It records the requests your app serves and the calls your app makes to databases and other services, then replays them as tests with those calls mocked. You change no code: Keploy captures traffic with eBPF on Linux and in user space on macOS and Windows.

:::tip Ready to try it?

[Record and replay your app](/docs/server/install/) in about five minutes: install the CLI, record a few requests, and replay them as tests.

:::

Looking for a different kind of testing? The [Overview](/docs/) lists every Keploy product.

## How it works

### Step 1: Record your app's traffic

Start your app through `keploy record` and use it as usual, with curl, Postman or your frontend. Keploy saves each request and its response as a test case, and each call your app makes to answer it (a database query, an HTTP call to another service) as a mock. Both are YAML files in your project's `keploy/` folder.

<RecordDiagram />

When you stop recording with Ctrl+C, Keploy replays what it just recorded once, to learn which fields change on every run (timestamps, generated IDs) so they don't fail later runs. It then prints a summary and a link to the report on [app.keploy.io](https://app.keploy.io).

### Step 2: Replay it as tests

After you change your code, run `keploy test`. Keploy:

1. starts your app and waits for it (`--delay`, 5 seconds by default, or `--health-url`),
2. sends each recorded request to it,
3. answers your app's calls to databases and other services from the recorded mocks, so none of them needs to be running,
4. compares each response with the recorded one, ignoring the fields it learned change on every run.

<ReplayDiagram />

It prints each test's result and a summary, and writes the report to `keploy/reports/`. You run the same tests on your machine or in CI.

### Step 3: Commit and run in CI

Commit the tests and each test set's `config.yaml`. When a replay passes, Keploy uploads the mocks to your Keploy account and pins them by hash, so a teammate's machine or a CI job replays against exactly the same mocks.

<RecordToCIDiagram />

## Key features

- **[No code changes](/docs/concepts/what-are-keploy-features/#no-code-changes):** no SDK, no annotations, no test code to write.
- **[Multi-step flows](/docs/concepts/what-are-keploy-features/#multi-step-flows):** login, create, read back; every call recorded in order, including writes.
- **[Noise detection](/docs/concepts/what-are-keploy-features/#noise-detection):** timestamps and generated IDs are learned and ignored.
- **[Time freezing](/docs/concepts/what-are-keploy-features/#time-freezing):** tokens recorded yesterday still pass today.
- **[Same mocks everywhere](/docs/concepts/what-are-keploy-features/#same-mocks-everywhere):** local runs, teammates and CI replay the same pinned mocks.
- **[Combined coverage](/docs/concepts/what-are-keploy-features/#combined-coverage):** Keploy's coverage merged with your unit tests.
- **[Live traffic from Kubernetes](/docs/concepts/what-are-keploy-features/#kubernetes):** record a deployment, replay it anywhere.

[See all key features](/docs/concepts/what-are-keploy-features/), with how each one works.

## What you need

- **A Keploy account.** `keploy record` and `keploy test` ask you to sign in the first time; in CI you set `KEPLOY_API_KEY`. Signing up is free.
- **A supported platform.** Linux (kernel 5.10 or later) for any language, natively or with Docker or Podman. macOS on Apple Silicon and Windows on x86-64 natively for Go, Node.js, Python and Java apps, and with Docker for the rest. Intel Macs aren't supported. [Platform requirements](/docs/concepts/platform-requirements/) has the details.
- **Your app's dependencies, while you record.** Recording calls the real database and services; replay doesn't need them.

:::tip
Record from an environment with low traffic first. For a busy environment, see [Deduplication](/docs/keploy-cloud/deduplication/).
:::

<NextSteps items={[
{title: "Record and replay", description: "Install the CLI, record an app and replay it in about 5 minutes.", href: "/docs/server/install/"},
{title: "Architecture", description: "The CLI, the agent, the ports it uses, and what goes to Keploy's cloud.", href: "/docs/keploy-explained/how-keploy-works/"},
{title: "Why Keploy", description: "Where it fits next to unit tests and mocks, and when it isn't a fit.", href: "/docs/keploy-explained/why-keploy/"},
{title: "Kubernetes", description: "Record live traffic from a cluster with the K8s proxy.", href: "/docs/quickstart/k8s-proxy-overview/"},
]} />
