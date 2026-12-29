---
id: integration-testing-faq
title: Integration Testing FAQ
sidebar_label: Integration testing FAQ
description: "Answers to common questions about Keploy integration testing: prerequisites, supported platforms and protocols, sign-in, where tests and mocks are stored, CI and code changes."
tags:
  - explanation
  - faq
---

Short answers to common questions about recording and replaying integration tests with Keploy. For how it works end to end, see [How Keploy Works](/docs/keploy-explained/how-keploy-works/).

### What do I need to use Keploy?

- An app that serves an API: HTTP (REST or GraphQL), gRPC, or server-sent events.
- A supported platform: Linux, macOS, or Windows (natively, with WSL, or with Docker). On Linux, Keploy uses eBPF. See [Install Keploy](/docs/server/install/).
- Docker, if your app runs in containers.
- A free Keploy account. `keploy record` and `keploy test` sign you in before they run.

You do not need a Keploy SDK. Recording and replay work without any Keploy package in your app.

### Does Keploy require code changes?

No. Keploy records and replays without changes to your code. Keploy's language packages are only for [code coverage](/docs/quickstart/code-coverage/) and, for Java, dynamic deduplication. They do not control recording.

### Does Keploy mock databases and other dependencies?

Yes. While recording, Keploy captures your app's outgoing calls (databases, caches, queues, other services) as mocks. During replay it serves those mocks, so tests run without the real dependencies.

### Which protocols does Keploy support?

Without `--low-latency` (the default on every platform, and the only mode on macOS and Windows), Keploy records incoming plain HTTP (REST and GraphQL), server-sent events, and, on Linux and macOS, gRPC without TLS (`h2c`). On Linux and macOS, an HTTPS client connection passes straight to your app without being read and records no test cases: serve plain HTTP while recording and replaying. On Windows, Keploy records outgoing HTTPS across Node.js, Python, Go (1.27 or later), Java (Java 8 or later), and .NET, and also records incoming HTTPS for Java (Java 8 or later) and .NET apps without installing any certificate: see [Record and replay an HTTPS app on Windows](/docs/traffic-replay/run-locally/windows/). With `keploy record --low-latency` on Linux, and eBPF capture in Kubernetes, Keploy also records incoming HTTPS (for OpenSSL, BoringSSL, Go, and Java TLS). For outgoing dependencies, Keploy mocks HTTP/HTTPS and common databases and services. `keploy test` has `--grpc-port`, `--proto-file` and `--proto-dir` for gRPC, and `--sse-port` for server-sent events. Support for dependencies differs by platform; see the [installation pages](/docs/server/install/).

### Where are my tests and mocks stored?

In a `keploy/` folder in your project. Each test set has a `tests/` folder and a `mocks.yaml` file. After a green run, Keploy uploads the mocks to the Keploy mock registry and stores their hash in the test set's `config.yaml`. Commit `keploy/` (without `mocks.yaml` and `reports/`, which `keploy/.gitignore` excludes) and `keploy.yml`.

### How do I configure Keploy?

With `keploy.yml` in your project, or with flags on each command. Run `keploy config defaults` to print every setting with its default. See [Configuration file](/docs/running-keploy/configuration-file/).

### Can I run Keploy in CI?

Yes. CI runs `keploy test` with a service-account key in the `KEPLOY_API_KEY` variable. See [Run Keploy in CI](/docs/ci-cd/overview/).

### Does Keploy work with microservices and Kubernetes?

Yes. Record each service on its own, or use [Traffic Replay](/docs/traffic-replay/overview/) to record live traffic from services in a Kubernetes cluster. It's on every plan.

### Can I test legacy apps?

Yes, as long as the app serves an API. Keploy records and replays its traffic without changes to the code.

### Is Keploy free?

Yes. Keploy works with a free account; free-tier runs have a usage allowance, and paid plans add more features. See [pricing](https://keploy.io/pricing). The project is developed in the open on [GitHub](https://github.com/keploy/keploy).

## Related

- [API Testing FAQ](/docs/keploy-explained/api-testing-faq/)
- [Unit Testing FAQ](/docs/keploy-explained/unit-testing-faq/)
- [Troubleshooting](/docs/keploy-explained/common-errors/)
