---
id: keploy-terms
title: Keploy terms
sidebar_label: Keploy terms
description: "The words the Keploy docs use for each thing, with one name per thing: Keploy Console, k8s-proxy, Keploy agent, coding agent, test, mock, recording, auto-replay, Keploy branch and the rest."
keywords:
  - keploy glossary
  - keploy terms
  - keploy console
  - k8s-proxy
  - keploy agent
---

The Keploy docs use one name for each thing. This page lists those names, what each one means, and the other words you may meet for it. For general testing terms, such as idempotency or behaviour-driven development, see the [testing glossary](/docs/concepts/general-glossary/).

## Products and parts

| Term                                      | What it is                                                                                                                                                                                             | Not to be confused with                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| **Keploy Console** (then **the Console**) | The web app at [app.keploy.io](https://app.keploy.io), where you connect clusters, start recordings and review results.                                                                                | Older pages call it the dashboard.                                       |
| **Keploy Cloud**                          | The hosted service that stores your tests, mocks and reports, unless you self-host.                                                                                                                    | The Console is the screen you use; Keploy Cloud is where the data lives. |
| **Keploy CLI**                            | The `keploy` command you install on your machine or in CI.                                                                                                                                             |                                                                          |
| **k8s-proxy**                             | The service you install with Helm, once per Kubernetes cluster. It links that cluster to Keploy, starts recordings and runs auto-replay.                                                               | Some Console messages call it "the agent".                               |
| **Keploy agent**                          | The part that records traffic: a sidecar container in each recorded pod, or one node agent per node in DaemonSet mode. See [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/). | Not k8s-proxy, and not a coding agent.                                   |
| **coding agent**                          | An AI tool that runs commands for you, such as Claude Code, Cursor, GitHub Copilot or Codex. See [Use Keploy with AI coding agents](/docs/running-keploy/use-with-ai-agents/).                         | Not the Keploy agent.                                                    |

## What Keploy records

| Term                      | What it is                                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **record**, **recording** | Capturing an app's traffic. A recording runs from start to stop on one app.                                                              |
| **app**                   | One service Keploy records. On Kubernetes it is named after its deployment, as `namespace.deployment`, such as `shop.orders`.            |
| **test**                  | One request and the response the app sent to it. The CLI and its files call it a test case.                                              |
| **test set**              | A group of tests, kept per recording and per release.                                                                                    |
| **mock**                  | One call the app made to a dependency (a database, a queue, another API) and the answer it got. A replay answers the call from the mock. |

## UI Testing

| Term                   | What it is                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **UI Testing**         | The product that builds UI tests from what real users do in your web app. See [How UI Testing works](/docs/ui-testing/how-it-works/).                                                      |
| **UI capture**         | The recording step of UI Testing: the capture SDK records visits in the browser. It is part of UI Testing, not a separate product, and some page and sidebar names still say "UI capture". |
| **capture SDK**        | `@keploy/capture-sdk`, the package you add to your web app to record visits. See [Install the capture SDK](/docs/ui-capture/install-sdk/).                                                 |
| **visit**, **session** | One page load of your app and the in-app navigation that follows it. A visit ends after 30 minutes without activity.                                                                       |
| **flow**               | What a user did on one page: the steps they took and the network calls those steps made. Each page of a visit is its own flow.                                                             |
| **journey**            | The path a visit took through your pages: its flows, in order. Each journey comes with the share of sessions that took it. See [Journeys and replay](/docs/ui-capture/journeys/).          |

## What happens after recording

| Term                                        | What it is                                                                                                                                                                                                                 |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **replay**                                  | Running the recorded tests again, with every dependency call answered from the mocks.                                                                                                                                      |
| **auto-replay**                             | The replays Keploy runs inside your cluster, against the build a recording came from, to sort stable tests from noise. See [Auto-replay](/docs/traffic-replay/auto-replay/).                                               |
| **Replayable**, **Noisy**, **Unreplayable** | How auto-replay sorts each test: it replayed and matched; some fields change on every call and are now ignored; or Keploy couldn't replay it. See [Results](/docs/traffic-replay/auto-replay/results/).                    |
| **noise**                                   | Fields that change on every call, such as timestamps and generated IDs, which later comparisons ignore.                                                                                                                    |
| **main** (test data)                        | The tests every pull request is checked against. It is Keploy's copy of your test data, not git's `main` branch.                                                                                                           |
| **Keploy branch**                           | A copy of an app's test data for one pull request, the way a git branch is a copy of your code. Its changes reach main when the pull request merges. See [Review test changes](/docs/traffic-replay/review-test-changes/). |
