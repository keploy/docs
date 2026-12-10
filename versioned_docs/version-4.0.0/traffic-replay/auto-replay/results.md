---
id: results
title: See the auto-replay results
sidebar_label: Read results
pagination_label: Auto-replay results
description: "Read auto-replay results: keploy k8s status, the Active recording page's rounds, Auto-Replay History, what Replayable and Unreplayable mean, tests filtered in pass 1, and debug bundles."
keywords:
  - auto replay history
  - replayable
  - noisy
  - unreplayable
  - debug bundle
interface_switch: true
---

Each auto-replay replays the new tests in [two passes](/traffic-replay/auto-replay/how-it-works/#why-two-passes) and sorts them into two groups:

| Result           | Means                                                                                                                                                                                      | What happens to the test                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| **Replayable**   | It passed Pass 2. This includes tests with fields that change on every call, which Keploy found and now ignores; the Console marks them **✨ Detected & fixed N noisy fields**             | It's part of the suite that checks pull requests |
| **Unreplayable** | It was filtered in Pass 1 or failed Pass 2: for example no mock matched a call, or the response's shape changed. See [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/) | It's left out of pull-request runs               |

<CLI>

## From the CLI

```bash
keploy k8s status --app shop.orders
```

This shows where the service is in the loop, including the latest auto-replay's result, and prints the next command to run:

```output
summary:  shop/orders has 1 recorded test set(s). 10 replayable, 0 unreplayable. Latest auto-replay: 10 of 10 passed, 0 failed.
```

The summary adds a clause when it applies:

- `, with changing fields auto-detected and ignored in N`: N of the passed tests passed with fields that Keploy found change and now ignores.
- `(N of the failed failed pass 1 and were filtered, not re-run)`: N of the failed tests were filtered in Pass 1.

The failed tests are then listed under `Failed in pass 1 (filtered, not re-run): ...` and `Failed in pass 2: ...`.

An org admin can run the latest recording's auto-replay again:

```bash
keploy k8s autoreplay retry --app shop.orders
```

Retry while the deployment still runs the release that was recorded, and if you changed noise or worker mocks on a Keploy branch, merge it first. See [After you fix the cause](/traffic-replay/auto-replay/how-it-works/#after-you-fix-the-cause).

</CLI>

<Console>

## While the recording runs

On the **Active recording** page, **Auto-replay rounds** lists each round so far. **View running auto-replay** opens the round that's running now, on the **Active auto replay** page:

- **Test cases** and **Test sets** replayed so far, and how many are **Replayable** and **Unreplayable**. **incl. N filtered in pass 1** under **Unreplayable** counts the tests filtered in Pass 1.
- Each test as it finishes, and each test set's progress. The running set shows **Pass 1 of 2** or **Pass 2 of 2**. Once Pass 2 starts, the tests filtered in Pass 1 are grouped under **Failed in pass 1 (filtered, not re-run)**.
- The **Replay pod**: where it was scheduled, and when its setup, the Keploy agent and your app became ready. Each test set runs in its own replay pod; between Pass 1 and Pass 2, Keploy normally restarts only the app container in place on that same pod (falling back to a fresh replay pod only when in-place restart isn't available or safe).
- **Stop auto-replay**, to cancel the round.

## Auto-Replay History

Open it from the deployment's **⋮** menu, or from the **Active recording** page.

<Screenshot src="/img/traffic-replay/console/auto-replay-history.webp" alt="Auto-Replay History for shop/orders: a recording expanded to its Auto Replay Run #1, with 10 of 10 tests replayable" />

- Each row is a recording, with its release tag (the tag of the image it recorded, such as `docs` for `orders:docs`), its captured tests, its duration, and a bar of replayable and unreplayable tests. Filter by **Release tag** and by date.
- Expand a row to see its **Captured Test Cases** and its **Auto Replay Runs** (**Auto Replay Run #1**, **#2** and so on), with each test's result. Tests filtered in Pass 1 are grouped per test set under **Failed in pass 1 (filtered, not re-run)**. Open one to see its Pass 1 reason and its **Pass 1 response (whole recorded mock pool)**.

</Console>

## Debug bundles

A run with at least one unreplayable test offers **Download debug bundle**: a zip with a snapshot of the mocks and the app's logs (including both the Pass-1 `-pass1.log` and Pass-2 app logs when Pass 2 restarted the app container in place on the same replay pod), for you or Keploy support to see why. To build one on every round, turn on **Debug Bundle** in [Record config](/traffic-replay/record-traffic/debugging/). More in [Troubleshooting](/traffic-replay/troubleshooting/#debug-bundles).

## Troubleshooting

- **Many tests are Unreplayable.** Open one to see why. For a call no mock answered, see [When a test is missing a mock](/traffic-replay/auto-replay/how-it-works/#when-a-test-is-missing-a-mock). Every cause and its fix is in [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/).
- **Tests fail only on dates or tokens.** That run used the real clock. See [Time freezing](/traffic-replay/auto-replay/time-freezing/).
- **No auto-replay has run yet.** The first round runs when an [interval](/traffic-replay/auto-replay/interval/) ends with tests captured, then waits the [initial delay](/traffic-replay/auto-replay/initial-delay/) for your app.
- **The replay pod changes or shows restarts during a round.** That's expected: each test set gets its own replay pod, Pass 2 normally restarts only the app container in place on that same pod after cleaning app-owned storage (`RESTARTS >= 1`), and Keploy creates a fresh pod between passes only when falling back (for example with shared or non-`emptyDir` writable volumes, over-bound init-seeded volumes, or older agents). See [Replay pods during a round](/traffic-replay/auto-replay/how-it-works/#replay-pods-during-a-round).
