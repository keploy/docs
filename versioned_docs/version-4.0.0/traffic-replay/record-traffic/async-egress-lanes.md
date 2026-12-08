---
id: async-egress-lanes
title: Async egress lanes
description: "Async egress lanes tell Keploy about dependency calls your app makes on its own schedule, such as a poller or a config watch, so a replay never runs out of mocks for them."
keywords:
  - async egress lanes
  - httpPoll
  - background calls
  - polling
---

Most dependency calls happen because a request came in. Some don't: a config watch, a background poller, a retry loop. Your app makes those **on its own schedule**, so a replay can't know how many times they'll fire.

## Why it matters

Keploy serves each recorded mock once. A call that fires an unpredictable number of times at replay can **run out of mocks**, which leaves the replay with a call it can't answer. See [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/).

A **lane** fixes that. It matches these calls by their shape, and serves its mock **every time** instead of once. Lanes carry into replay automatically.

## The two kinds

| Kind         | For                                                              | While recording                                                                                       | At replay                                          |
| ------------ | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| **httpPoll** | A long poll or watch                                             | Only changes in the value are recorded, so an endpoint polled every second doesn't bloat the test set | Keploy paces the client instead of letting it loop |
| **http**     | Fire-and-forget calls, such as a metrics push or a token refresh | Every call is recorded                                                                                | Keploy answers at once                             |

## Add one

In **Start Recording**, step **Record config**, open **Advanced settings**. Under **Async egress lanes**, add a lane and pick its kind. There are none until you add one.

## Related

- [Worker-mock rules](/traffic-replay/record-traffic/worker-mock-rules/): for calls made once per worker process.
- [Telemetry and egress passthrough](/traffic-replay/record-traffic/telemetry-passthrough/): to keep metrics and tracing calls out of the recording altogether.
