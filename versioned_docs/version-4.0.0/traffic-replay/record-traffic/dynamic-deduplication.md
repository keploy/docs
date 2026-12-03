---
id: dynamic-deduplication
title: Dynamic deduplication
description: "Dynamic deduplication in Record config: Keploy flags tests that run the same code path as duplicates during auto-replay. Java apps only. How it differs from static deduplication, and how many tests each group keeps."
keywords:
  - dynamic deduplication
  - duplicate tests
  - java
  - tests kept per duplicate group
---

**Off by default. Java apps only.** Dynamic deduplication finds tests that exercise the **same code path** in your app, and flags the extras as duplicates. It runs during auto-replay, not while recording.

## Static or dynamic

Only one can be on. Turning one on turns the other off.

|            | Static deduplication                    | Dynamic deduplication                         |
| ---------- | --------------------------------------- | --------------------------------------------- |
| Default    | On                                      | Off                                           |
| Works on   | Any app                                 | Java apps                                     |
| Decides by | The **shape** of the request            | The **code path** the request runs            |
| When       | While recording: a duplicate is dropped | During auto-replay: a duplicate is flagged    |
| Needs      | Nothing                                 | Keploy instruments the app during auto-replay |

Start with [static deduplication](/keploy-cloud/static-deduplication/): it's on already and needs nothing from your app. Switch to dynamic when you want duplicates judged by what your code does, not by what the request looks like.

## Turn it on

In **Start Recording**, step **Record config**, switch on **Dynamic deduplication**.

<Screenshot src="/img/traffic-replay/console/record-config.webp" alt="The Record config step: Low Latency Mode on, Filters, Static deduplication on, and Dynamic deduplication" width="560" />

## How many tests each group keeps

**Tests kept per duplicate group**, from 1 to 10. Each code path keeps up to that many tests: the ones whose requests differ most, so the group still has others when one of them later fails. Leave it blank for the cluster's default, 3 unless your admin changed it.

## Outside Kubernetes

For the `keploy` CLI on your machine, with the Go SDK or the Java agents, see [Dynamic deduplication with the CLI](/keploy-cloud/deduplication/).
