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

At replay, each test is served [its own mocks and the ones the test set shares](/traffic-replay/auto-replay/how-it-works/#at-replay). A call that runs on its own schedule can land in any test, so it needs an answer that every test can use.

A **lane** gives it one. It matches these calls by their shape, and serves its mock **every time** your app makes one. Lanes carry into replay automatically.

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
