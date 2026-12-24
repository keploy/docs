---
id: code-coverage
title: Test Coverage
sidebar_label: Overview
pagination_label: Test coverage
description: How Keploy reports code coverage for your recorded tests in Go, Java, JavaScript and Python, what to install for each language, and how to merge it with unit test coverage.
tags:
  - testing
  - code coverage
  - coverage
keywords:
  - code coverage
  - keploy coverage
  - go coverage
  - jacoco
  - nyc
  - coverage.py
  - schema coverage
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

When `keploy test` replays your tests, Keploy can measure which lines of your app's code those tests run. You can then merge that with your unit test coverage to see the total.

:::note You do not need an SDK to record or replay
`keploy record` and `keploy test` work without any Keploy package in your app. The tools on this page are only for code coverage (and, for Java, dynamic deduplication).
:::

## What Keploy reports

- **Line coverage of your app**, per test run. Keploy writes it to `keploy/reports/test-run-N/coverage.yaml`, next to the test set reports.
- **Schema coverage** for apps recorded from Kubernetes with [Traffic Replay](/docs/traffic-replay/overview/): how much of your API schema the recorded tests cover. See [Check coverage](/docs/developer/coverage/).

## What to install for each language

| Language             | What you need                                                                                                                                                                                                        | Current version       | Guide                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------- |
| Go                   | No package. Build with `go build -cover`                                                                                                                                                                             | Go 1.20 or later      | [Go](/docs/server/sdk-installation/go/)                 |
| Java (line coverage) | JaCoCo runtime agent `0.8.13`. Keploy attaches it from your local Maven repository; fetch it once with `mvn dependency:get -Dartifact=org.jacoco:org.jacoco.agent:0.8.13:jar:runtime`, or pass `--jacoco-agent-path` | `0.8.13`              | [Java](/docs/server/sdk-installation/java/)             |
| Java (dynamic dedup) | `io.keploy:keploy-sdk`, which bundles JaCoCo; attach only `keploy-sdk.jar`                                                                                                                                           | `2.4.0` (min `2.3.0`) | [Java](/docs/server/sdk-installation/java/)             |
| JavaScript           | [`nyc`](https://www.npmjs.com/package/nyc)                                                                                                                                                                           | `18.0.0`              | [JavaScript](/docs/server/sdk-installation/javascript/) |
| Python               | [`coverage`](https://pypi.org/project/coverage/) (coverage.py)                                                                                                                                                       | `7.18.0`              | [Python](/docs/server/sdk-installation/python/)         |

The Java agent collects per-test coverage for [dynamic deduplication](/docs/server/sdk-installation/java/) (Enterprise). It does not record traffic or mock dependencies.

## How it works

1. Prepare your app for coverage: a `-cover` build for Go; for Java, the JaCoCo `0.8.13` runtime agent in `~/.m2` (or `--jacoco-agent-path`); `nyc` for JavaScript; `coverage` for Python.
2. Run `keploy test -c "<command that starts your app>"`. Keploy starts the app, replays the tests and stops the app.
3. Keploy writes the coverage for the run under `keploy/reports/`.
4. Merge it with your unit test coverage using the language's own tool (`go tool covdata`, `nyc merge`, `coverage combine --append`).

To skip coverage on a run, pass `--skip-coverage` to `keploy test`. Note: if the JaCoCo `0.8.13` runtime agent is in `~/.m2`, Keploy also attaches it automatically during Java `--dedup` runs (which conflicts with `keploy-sdk.jar`); pass `--skip-coverage` on `--dedup` runs or keep that jar out of `~/.m2`.

## Try it on a sample

- [Sample Go apps](/docs/quickstart/golang-filter/)
- [Sample Java apps](/docs/quickstart/java-springboot-filter/)
- [Sample Python apps](/docs/quickstart/python-filter/)
- [PetClinic app](/docs/quickstart/pet-clinic/): a Java app with JaCoCo coverage.
