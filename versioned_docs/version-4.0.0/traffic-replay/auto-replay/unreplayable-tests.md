---
id: unreplayable-tests
title: Unreplayable tests
description: "What an unreplayable Keploy test is, why it happens (filtered in pass 1 or failed in pass 2), whether it's a problem in your app, and how to bring the number down."
keywords:
  - unreplayable tests
  - auto replay
  - no mock matched
  - filtered
  - set aside
  - debug bundle
---

An **unreplayable** test is one auto-replay **couldn't verify** against the build it was recorded from. Keploy leaves it out of pull-request runs.

Auto-replay replays each new test in [two passes](/traffic-replay/auto-replay/how-it-works/#why-two-passes), so a test is unreplayable when it was:

- **filtered in Pass 1:** it made an outgoing call that was never recorded anywhere (for reads and writes alike, even when the response still matches), or it failed with every recorded mock available for a reason noise can't explain. It isn't run again in Pass 2. The Console marks it **Filtered in pass 1 · not re-run**.
- **failed in Pass 2:** it got through Pass 1, but failed on a fresh replay pod with only the mocks it used and the noise Pass 1 learned.

The **Recordings** page counts one more kind as unreplayable, tests that were **not replayed**: no round saved a verdict for them before the recording ended, for example because the last round [ran out of time](/traffic-replay/auto-replay/how-it-works/#the-rounds-time-limit) or your app crashed in it.

## Is something wrong with my app?

Usually not. Auto-replay runs each test against **the same build it was recorded from**, so an unreplayable test usually isn't a regression. It means the replay didn't have everything the request depended on, such as a recording of one of its dependency calls.

The app's **Recordings** page splits the tests that failed in two. **Unreplayable** counts the tests to fix with the table below. **Bugs** counts the tests where Keploy answered every outgoing call (or there were none) but your app's response still changed: review those, since the difference comes from inside your app, such as state left by earlier requests or values that differ between runs.

| Result           | Means                                                                                             | What happens to the test           |
| ---------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Replayable**   | It passed Pass 2, including tests with fields that change on every call, which Keploy now ignores | It's part of the suite             |
| **Unreplayable** | It was filtered in Pass 1 or failed Pass 2                                                        | It's left out of pull-request runs |

A few unreplayable tests cost you only their coverage. The rest of the suite still runs.

## Why it happens, and what to do

| Cause                                                                                                                                                                   | Whose side    | What to do                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A call happens once per worker,** such as fetching a JWKS at startup, so only one test has its mock.                                                                  | A setting     | Make it a worker mock: **Mark as worker mock** on the call if it's offered, or **Worker mocks** in the test set's **⋮** menu on the **Recordings** page. A [worker-mock rule](/traffic-replay/record-traffic/worker-mock-rules/) marks it in later recordings.                                                    |
| **A call fires on its own schedule,** such as a poller, a heartbeat or a config watch, and runs out of mocks.                                                           | A setting     | Let the app idle between requests while recording. For HTTP, add an [async egress lane](/traffic-replay/record-traffic/async-egress-lanes/). See [Background calls](/traffic-replay/auto-replay/how-it-works/#background-calls).                                                                                  |
| **A dependency call wasn't captured** while recording.                                                                                                                  | The recording | See [Capture loss warnings](/running-keploy/capture-loss/), then record again.                                                                                                                                                                                                                                    |
| **A read wasn't recorded anywhere in the set,** because the app answered it from a cache it filled before the recording started.                                        | The recording | Record from a fresh pod start, so the start-up capture holds the reads that fill the cache.                                                                                                                                                                                                                       |
| **The body of a request your app sends carries a value that's different every time,** such as a timestamp or a nonce.                                                   | Automatic     | Auto-replay learns changing request-body fields on recorded calls automatically in Pass 1 (calls that were never recorded anywhere are never learned as noise). See [Mock noise detection](/traffic-replay/auto-replay/mock-noise-detection/) and record again if the recording predates this behavior.           |
| **The app didn't make a call recorded under the test,** and the response differs.                                                                                       | Your app      | Compare the recorded and replayed responses. If they differ only in values that change on every call, [add those fields as noise](/traffic-replay/auto-replay/how-it-works/#add-noise-yourself). See [When a recorded call isn't made](/traffic-replay/auto-replay/how-it-works/#when-a-recorded-call-isnt-made). |
| **The response changed in a way that needs your review,** such as a different status code, a field added or removed, or a changed cookie.                               | Your app      | Compare the recorded and replayed responses. If the difference is expected, list the field or header as [noise](/traffic-replay/auto-replay/noise/). For an array that changes length, list the array's own path, such as `data.items`: everything under it is ignored.                                           |
| **It failed in Pass 2** after getting through Pass 1: its response depends on state that an earlier test leaves in the app, or changes in a way one replay didn't show. | Your app      | Check whether the endpoint depends on earlier requests. If a field changes on every call, list it as [noise](/traffic-replay/auto-replay/noise/).                                                                                                                                                                 |
| **It wasn't replayed:** no round saved a verdict for it before the recording ended.                                                                                     | A setting     | [Retry the auto-replay](#after-you-fix-the-cause). If it ran out of time, raise `autoReplay.maxDuration` first. If your app crashed, [fix that first](/traffic-replay/auto-replay/how-it-works/#pass-2).                                                                                                          |
| **The protocol isn't supported.**                                                                                                                                       | Keploy        | Nothing to change in your app. Send the debug bundle to Keploy support.                                                                                                                                                                                                                                           |

A test that fails only on dates or tokens may have run with the real clock. See [Time freezing](/traffic-replay/auto-replay/time-freezing/).

## Find out why one is unreplayable

- **In the Console,** open the test on the app's **Recordings** page. **Why is this test unreplayable?** gives the reason, such as **Filtered in pass 1 (not re-run)** or **Unmatched dependency call**, and lists the test's **Outgoing calls during replay**. What each reason means is in [Debug a test that didn't make the suite](/traffic-replay/auto-replay/how-it-works/#debug-a-test-that-didnt-make-the-suite).
- **Download debug bundle** is offered on a run with at least one unreplayable test: a zip with a snapshot of the mocks and the app's logs, for you or Keploy support.
- **From the CLI,** `keploy k8s status --app <app>` shows how many tests are replayable and unreplayable, and lists the failed tests under `Failed in pass 1 (filtered, not re-run)` and `Failed in pass 2`.

## After you fix the cause

Record again, so the new settings apply. If the deployment still runs the release that was recorded, an org admin can also run the latest recording's auto-replay again:

```bash
keploy k8s autoreplay retry --app shop.orders
```

If a test also has fields that change on every call, [add them as noise](/traffic-replay/auto-replay/how-it-works/#add-noise-yourself) before you retry. You add noise to a test on a Keploy branch, so merge the branch first. See [After you fix the cause](/traffic-replay/auto-replay/how-it-works/#after-you-fix-the-cause).
