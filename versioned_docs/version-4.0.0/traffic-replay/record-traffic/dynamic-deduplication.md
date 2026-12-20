---
id: dynamic-deduplication
title: Dynamic deduplication
description: "Dynamic deduplication in Record config: Keploy removes tests that run the same code path as duplicates (not kept as tests; they can't be restored) during auto-replay, for Java and Go apps. How it differs from static deduplication, what each language needs, and how many tests each group keeps."
keywords:
  - dynamic deduplication
  - duplicate tests
  - java
  - go
  - tests kept per duplicate group
---

**Off by default. For Java and Go apps.** Dynamic deduplication finds tests that exercise the **same code path** in your app, and removes the extras as duplicates (not kept as tests; they can't be restored). It runs during auto-replay, not while recording.

## Static or dynamic

Only one can be on. Turning one on turns the other off.

|            | Static deduplication                    | Dynamic deduplication                      |
| ---------- | --------------------------------------- | ------------------------------------------ |
| Default    | On                                      | Off                                        |
| Works on   | Any app                                 | Java and Go apps                           |
| Decides by | The **shape** of the request            | The **code path** the request runs         |
| When       | While recording: a duplicate is dropped | During auto-replay: a duplicate is removed |
| Needs      | Nothing                                 | Java: nothing. Go: a coverage build        |

Start with [static deduplication](/keploy-cloud/static-deduplication/): it's on already and needs nothing from your app. Switch to dynamic when you want duplicates judged by what your code does, not by what the request looks like.

## Turn it on

In **Start Recording**, step **Record config**, switch on **Dynamic deduplication**.

<Screenshot src="/img/traffic-replay/console/record-config.webp" alt="The Record config step: Low Latency Mode on, Filters, Static deduplication on, and Dynamic deduplication" width="560" />

## What your app needs

| Language | What to do                                                                                                                                                                                                                                                          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Java** | Nothing. Keploy adds its coverage agent to the replay pod. Don't put `keploy-sdk.jar` or a JaCoCo agent in the app's image. The app must be compiled for Java 26 or below (Java 27 from k8s-proxy 3.9.0); a newer one gets no coverage, so no duplicates are found. |
| **Go**   | Build the app with `-cover -covermode=atomic`, and use `github.com/keploy/go-sdk/v3` v3.4.1 or newer. Your cluster's admin sets `dedupCoverage.language=go` in the k8s-proxy Helm values.                                                                           |

The language is one setting for the whole k8s-proxy installation: Java or Go, not both. See [Go apps](/keploy-cloud/deduplication/#go-apps) for the Go build steps.

## How many tests each group keeps

**Tests kept per duplicate group**, from 1 to 10. Each code path keeps up to that many tests: the ones whose requests differ most, so the group still has others when one of them later fails. Leave it blank for the cluster's default, 3 unless your admin changed it.

## Outside Kubernetes

For the `keploy` CLI on your machine, with the Go SDK or the Java agents, see [Dynamic deduplication with the CLI](/keploy-cloud/deduplication/).
