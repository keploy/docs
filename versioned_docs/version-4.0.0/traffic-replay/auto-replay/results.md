---
id: results
title: See the auto-replay results
sidebar_label: Read results
pagination_label: Auto-replay results
description: "Read auto-replay results: keploy k8s status, the Active recording page's rounds, Auto-Replay History, what Replayable, Noisy and Unreplayable mean, and debug bundles."
keywords:
  - auto replay history
  - replayable
  - noisy
  - unreplayable
  - debug bundle
interface_switch: true
---

Each auto-replay sorts the recording's tests into three groups:

| Result           | Means                                                                                                                                                                                | What happens to the test                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| **Replayable**   | It replayed and its response matched                                                                                                                                                 | It's part of the suite that checks pull requests                                                                          |
| **Noisy**        | Some fields changed on every call                                                                                                                                                    | Those fields are marked as noise, and later comparisons ignore them. The test stays in the suite and checks pull requests |
| **Unreplayable** | Keploy couldn't replay or sandbox it, for example no mock matched a call, or the protocol isn't supported. See [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/) | It's left out of pull-request runs                                                                                        |

<CLI>

## From the CLI

```bash
keploy k8s status --app shop.orders
```

This shows where the service is in the loop, including the latest auto-replay's result, and prints the next command to run:

```output
summary:  shop/orders has 1 recorded test set(s). 10 replayable, 0 unreplayable. Latest auto-replay: 10 passed, 0 failed, 0 noisy of 10.
```

An org admin can run the latest recording's auto-replay again:

```bash
keploy k8s autoreplay retry --app shop.orders
```

</CLI>

<Console>

## While the recording runs

On the **Active recording** page, **Auto-replay rounds** lists each round so far. **View running auto-replay** opens the round that's running now, on the **Active auto replay** page:

- **Test cases** and **Test sets** replayed so far, and how many are **Replayable**, **Noisy** and **Unreplayable**.
- Each test as it finishes, and each test set's progress.
- The **Replay pod**: where it was scheduled, and when its setup, the Keploy agent and your app became ready.
- **Stop auto-replay**, to cancel the round.

## Auto-Replay History

Open it from the deployment's **⋮** menu, or from the **Active recording** page.

<Screenshot src="/img/traffic-replay/console/auto-replay-history.webp" alt="Auto-Replay History for shop/orders: a recording expanded to its Auto Replay Run #1, with 10 of 10 tests replayable" />

- Each row is a recording, with its release tag (the tag of the image it recorded, such as `docs` for `orders:docs`), its captured tests, its duration, and a bar of replayable, noisy and unreplayable tests. Filter by **Release tag** and by date.
- Expand a row to see its **Captured Test Cases** and its **Auto Replay Runs** (**Auto Replay Run #1**, **#2** and so on), with each test's result.

</Console>

## Debug bundles

A run with at least one unreplayable test offers **Download debug bundle**: a zip with a snapshot of the mocks and the app's logs (including both the Pass-1 `-pass1.log` and Pass-2 app logs when Pass 2 restarted the app container in place on the same replay pod), for you or Keploy support to see why. To build one on every round, turn on **Debug Bundle** in [Record config](/traffic-replay/record-traffic/debugging/). More in [Troubleshooting](/traffic-replay/troubleshooting/#debug-bundles).

## Troubleshooting

- **Many tests are Unreplayable.** Open one to see why. A call with no matching mock often means a field in the request changes every time; turn on [Mock noise detection](/traffic-replay/auto-replay/mock-noise-detection/). Every cause and its fix is in [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/).
- **Tests fail only on dates or tokens.** That run used the real clock. See [Time freezing](/traffic-replay/auto-replay/time-freezing/).
- **No auto-replay has run yet.** The first round runs once the recording has captured tests, after the [initial delay](/traffic-replay/auto-replay/initial-delay/).
