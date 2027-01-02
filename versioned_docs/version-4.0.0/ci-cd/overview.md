---
id: overview
title: Run Keploy in CI
sidebar_label: Overview
pagination_label: Run Keploy in CI
pagination_prev: server/install
description: What a CI pipeline needs to replay Keploy tests - the Keploy CLI, a service-account key in KEPLOY_API_KEY, and the committed keploy folder - with links to GitHub Actions, GitLab CI and Jenkins.
tags:
  - ci
  - cd
  - ci/cd
keywords:
  - keploy ci
  - keploy test in ci
  - KEPLOY_API_KEY
  - service account key
  - github actions
  - gitlab ci
  - jenkins
---

import ProductTier from '@site/src/components/ProductTier';
import {RecordToCIDiagram} from '@site/src/components/KeployDiagrams';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

You record tests once on your machine, commit them, and CI replays them on every push or pull request with `keploy test`. This page covers what every pipeline needs. The provider pages show complete pipeline files.

:::note Which CI page do I need?
This page is for tests you recorded on your machine with `keploy record`. For a test suite you mock with Universal Mocker (`keploy mock replay`), see [Run the replay in CI](/docs/universal-mocker/guides/ci/). For tests recorded from Kubernetes (`keploy cloud replay`), see [Run on every pull request](/docs/traffic-replay/run-in-ci/).
:::

<RecordToCIDiagram />

## How it works

1. You record with `keploy record` and send requests to your app. When you stop, Keploy replays the new tests once to learn noisy fields.
2. On a green run, Keploy uploads the mocks to the mock registry and writes their hash into the test set's `config.yaml`.
3. You commit the tests, `config.yaml` and `keploy.yml`. The `mocks.yaml` files and `reports/` stay out of git (`keploy/.gitignore` lists them).
4. CI runs `keploy test`. It signs in with `KEPLOY_API_KEY`, downloads each test set's mocks by hash, starts your app and replays the tests.

## What CI needs

- **The Keploy CLI**, installed in the job:

  ```bash
  source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
  ```

- **A Linux runner.** On Linux, `keploy test` uses eBPF and starts its agent with `sudo`, so the runner needs passwordless `sudo`. Do not start `keploy` itself with `sudo`. Container-based runners need a privileged container.
- **`KEPLOY_API_KEY`**, stored as a CI secret. Use a service-account key: create one under **Settings > Service Accounts** in the Keploy Console, or with `keploy service-account key create`. Keploy refuses the older API key format. A personal access token (`kep_...`) also works, but it belongs to a person, so prefer a service-account key for pipelines. [Run on every pull request](/docs/traffic-replay/run-in-ci/) gives the same advice for `keploy cloud replay`.
- **Your committed `keploy/` folder and `keploy.yml`**, checked out into the job.
- **Your app's toolchain**, so the job can build and start the app.

## The command

In the folder that holds `keploy/`, run:

```bash
keploy test -c "APP_COMMAND" --delay 10
```

Replace `APP_COMMAND` with the command that starts your app.

`--delay` is how many seconds Keploy waits for the app to start before it sends the first test. The command exits non-zero if any test fails, which fails the job.

To generate a workflow across Traffic Replay, Universal Mocker, and UI Testing, run `keploy ci setup` (see [Set up CI/CD with Keploy](/docs/ci-cd/)). GitHub Actions (`--provider github_actions`), GitLab CI (`--provider gitlab_ci`) and Jenkins (`--provider jenkins`) are supported directly on Enterprise CLI `>= v3.13.24` (`v3.13.22`–`v3.13.23` need `--experimental-provider` for GitLab CI and Jenkins); other providers need `--experimental-provider`. `keploy ci doctor` checks a workflow's syntax, secrets and key expiry.

## Set up your provider

- [GitHub Actions](/docs/ci-cd/github/)
- [GitLab CI](/docs/ci-cd/gitlab/)
- [Jenkins](/docs/ci-cd/jenkins/)

Each page also shows `keploy cloud replay`, which replays tests recorded from a Kubernetes cluster with [Traffic Replay](/docs/traffic-replay/overview/).

To check every pull request against tests recorded from Kubernetes, with Keploy branches and reviewed test changes, see [Run on every pull request](/docs/traffic-replay/run-in-ci/).
