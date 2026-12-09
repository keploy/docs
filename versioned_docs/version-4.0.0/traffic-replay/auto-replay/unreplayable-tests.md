---
id: unreplayable-tests
title: Unreplayable tests
description: "What an unreplayable Keploy test is, why it happens, whether it's a problem in your app, and how to bring the number down."
keywords:
  - unreplayable tests
  - auto replay
  - no mock matched
  - debug bundle
---

An **unreplayable** test is one Keploy **couldn't replay**. It didn't fail: Keploy never got a fair result for it, so it leaves the test out of pull-request runs.

## Is something wrong with my app?

Usually not. Auto-replay runs each test against **the same build it was recorded from**, so an unreplayable test isn't a regression. It means Keploy couldn't recreate the conditions the request ran in, for example because a dependency call had no recording to answer it.

| Result           | Means                                | What happens to the test                                                                         |
| ---------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------ |
| **Replayable**   | It replayed and its response matched | It's part of the suite                                                                           |
| **Noisy**        | Some fields changed on every call    | Those fields are marked as noise, and later comparisons ignore them. The test stays in the suite |
| **Unreplayable** | Keploy couldn't replay or sandbox it | It's left out of pull-request runs                                                               |

A few unreplayable tests cost you only their coverage. The rest of the suite still runs.

## Why it happens, and what to do

| Cause                                                                                                                                                            | Whose side    | What to do                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------- |
| **No mock matched a call.** The request your app sends to a dependency carries a value that's different every time, such as a timestamp, a random ID or a nonce. | A setting     | Turn on [Mock noise detection](/traffic-replay/auto-replay/mock-noise-detection/) and record again. |
| **A call fires on its own schedule,** such as a poller, a config watch or a retry loop, and runs out of mocks.                                                   | A setting     | Add an [async egress lane](/traffic-replay/record-traffic/async-egress-lanes/).                     |
| **A call happens once per worker,** such as fetching a JWKS at startup, so only one test has its mock.                                                           | A setting     | Add a [worker-mock rule](/traffic-replay/record-traffic/worker-mock-rules/).                        |
| **A dependency call wasn't captured** while recording.                                                                                                           | The recording | See [Capture loss warnings](/running-keploy/capture-loss/), then record again.                      |
| **The protocol isn't supported.**                                                                                                                                | Keploy        | Nothing to change in your app. Send the debug bundle to Keploy support.                             |

A test that replays but **fails every time** is a different case: its response differs, often on dates or tokens. See [Time freezing](/traffic-replay/auto-replay/time-freezing/).

## Find out why one is unreplayable

- **In the Console,** open the test from **Auto-Replay History** or the app's **Recordings** page. **Why is this test unreplayable?** gives the reason.
- **Download debug bundle** is offered on a run with at least one unreplayable test: a zip with a snapshot of the mocks and the app's logs, for you or Keploy support.
- **From the CLI,** `keploy k8s status --app <app>` shows how many tests are replayable and unreplayable.

## After you fix the cause

Record again, so the new settings apply. An org admin can also run the latest recording's auto-replay again:

```bash
keploy k8s autoreplay retry --app shop.orders
```
