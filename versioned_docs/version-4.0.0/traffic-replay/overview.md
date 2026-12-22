---
id: overview
title: Traffic Replay
sidebar_label: Overview
pagination_label: Traffic Replay overview
description: Keploy turns real traffic from your Kubernetes environments into regression tests with mocks, runs them on every pull request, and keeps them current as your service changes.
keywords:
  - integration testing
  - regression testing
  - kubernetes
  - traffic capture
  - keploy cloud replay
---

Keploy turns real traffic from your Kubernetes environment into regression tests that run on every pull request. Every plan, including the free one, includes Traffic Replay.

It records the requests a service receives in a Kubernetes cluster, such as staging or production, and every call the service makes to its databases, queues and other APIs while it answers them. Each request, with the response the service sent, becomes a **test**. The calls to databases, queues and APIs become **mocks**. On every pull request, Keploy runs the tests against the pull request's build, answers each dependency call from the mocks, and shows you which responses changed.

You don't write the tests, and running them doesn't need the cluster they were recorded in. When a response changed on purpose, you delete the outdated tests on the pull request, a reviewer approves the deletion, and the next recording captures the new behaviour.

Already have your own tests? Use [Universal Mocker](/universal-mocker/overview/): it records the calls your tests make and runs them without their databases and APIs.

## What you get

- **Tests from real usage.** The suite covers the requests your users actually send, with their real payloads and edge cases. See [Record traffic](/traffic-replay/record-traffic/).
- **No dependency setup in CI.** Databases, caches, queues and downstream APIs are answered from the recorded mocks, so a pull request's job runs the service alone. See [Run on every pull request](/traffic-replay/run-in-ci/).
- **A reviewed record of behaviour changes.** A failing test is either a regression to fix, or an intended change that a reviewer approves before the pull request merges. See [Review test changes](/traffic-replay/review-test-changes/).
- **A real request, reproduced on your machine.** `keploy cloud replay` downloads recorded tests and replays them against a build on your machine, with the exact responses the dependencies returned in the cluster. You can reproduce a failure seen in production without the production environment. See [Run a replay](/traffic-replay/run-a-replay/) and [Reproduce a failure on your machine](/traffic-replay/troubleshooting/#reproduce-a-failure-on-your-machine).
- **Every database and service call behind a request.** A test keeps the calls the service made while it handled the request. Open a test on the app's **Recordings** page to see its request, its responses and each call with what came back. That helps you debug, not only catch regressions. See [Find out why a test failed](/traffic-replay/troubleshooting/#find-out-why-a-test-failed).

## Start here

Keploy works as a loop of four steps: **record** a service's traffic, **replay** it on every pull request, **review** what changed, then **fix** the code or **accept** the change. [How it works](/traffic-replay/how-it-works/) explains the loop on one page.

Then follow these pages in order:

1. **[Quickstart](/traffic-replay/quickstart/kubernetes/)** (Kubernetes), **[Local quickstart](/traffic-replay/quickstart/local/)** (Linux, macOS, Windows), or **[Linux VM / EC2 quickstart (Alpha)](/traffic-replay/quickstart/linux-vm/)**. Connect a cluster, attach to a Linux VM, or run on your own machine, record one service, and replay its tests against a build. You end with one recording replayed against your app.
2. **[Connect a cluster](/traffic-replay/connect-cluster/).** Install k8s-proxy with Helm, and choose where your tests are stored: Keploy Cloud, or your own network (self-hosted, on the Enterprise plan).
3. **[Record traffic](/traffic-replay/record-traffic/).** Start, watch and stop a recording of a deployment's live traffic. While it records, Keploy replays the new tests inside the cluster against the same build, which is called [auto-replay](/traffic-replay/auto-replay/), and keeps only the tests that give the same result every time.
4. **[Run on every pull request](/traffic-replay/run-in-ci/).** Add `keploy cloud replay` to GitHub Actions, GitLab CI or Jenkins. Every pull request's build is then checked against the recorded tests.
5. **[Review test changes](/traffic-replay/review-test-changes/).** Sort each failure into a regression to fix or an intended change to accept, and get the intended ones approved.
6. **[Keep tests current](/traffic-replay/keep-tests-current/).** Restore a test deleted by mistake, and bring a pull request's test changes up to date with main.

You can record, replay and review from the terminal or from the Keploy Console. A page that covers both has a **CLI / Console** switch under its title. Two steps need a terminal: installing k8s-proxy with Helm, and the CI step. To hand the whole loop to Claude Code, Cursor or another coding agent, see [Use with coding agents](/traffic-replay/coding-agents/).

New to a word on these pages? [Keploy terms](/concepts/keploy-terms/) gives the one name the docs use for each thing.
