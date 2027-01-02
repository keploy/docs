---
id: background-workers
title: Start-up calls and background work
sidebar_label: Start-up and background calls
description: Where the Universal Mocker records the calls your app makes outside a test, such as at start-up, for a cached token or from a poller, which test a replay answers each one in, and how sessionCalls serves a call to every test. Read from the Keploy 3.9.4 code.
tags:
  - mocks
  - replay
  - background work
  - service virtualization
keywords:
  - keploy mock
  - sessionCalls
  - start-up recording
  - TestMain
  - background worker
  - poller
  - exact matching
---

# Start-up calls and background work

Your app makes some calls that no test asks for. It opens a database
connection when it starts, fetches a token once and reuses it, or polls a queue
on a timer. This page says where Keploy records these calls, and which test a
replay answers each one in. It describes Keploy 3.9.4, as its code is written.

## Where a call is recorded

A replay of the whole run answers every call from the whole recording, as
[Step 4 of the Go quickstart](../quickstarts/go.md#step-4-replay-with-the-dependencies-off)
shows. Nothing on this page applies to it.

Keploy splits a recording by test whenever it knows where each test begins and
ends (through your framework's integration or
[per-test scoping](../mock-your-tests.md#per-test-scoping-optional)). Then:

- A call made while a test is open goes to that test's recording, whoever made
  it: the test, your app's code, a background thread, or another process.
- A call made outside every test, such as in Go's `TestMain`, goes to the
  set's start-up recording. A `keploy.lock` names it as the set's `@startup`
  entry, as [What it pins](./keploy-yml-and-lock.md#what-it-pins) shows.

## What a replay answers each call with

| The call                                                  | What replay serves                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| A call the test recorded                                  | The test's own recording                                                        |
| A database connection's start-up, made outside every test | The start-up recording, in every test                                           |
| An HTTP call made outside every test                      | The start-up recording, only when a `sessionCalls` entry names the call exactly |
| An HTTP call only another test recorded                   | Never: another test's recording of a call is served to that test only           |

A call that no recording answers is a miss, as
[A call has no recording](../troubleshooting.md#a-call-has-no-recording)
shows.

## Calls that were never recorded

What happens when a call was never recorded anywhere (not in any test, at
start-up, or between tests) depends on whether a test made it or your app made
it in the background, and which command you are running:

- **A test's call:** during Pass 1 of auto-replay (or the judging pass after
  `keploy mock record`), Keploy rejects the test and names the call — even if
  your app still returned the expected response — and does not run the test
  again in Pass 2. In a normal replay, Keploy refuses the call and **fails the
  test as a new call** (naming the operation and its target), for **both reads
  and writes**, even if the response still matches. In `keploy mock replay`,
  every unanswered dependency call fails the run by default (`--on-miss fail`).
- **One of the app's own background calls** (made outside any test):
  - In `keploy mock replay`, an unrecorded dependency call still fails the run
    by default (`--on-miss fail`). For recorded MongoDB background calls that
    repeat on their own schedule, declare a `kind: background` rule under
    `mock.rules` in `keploy.yml`; for an HTTP call made once per process, use
    `kind: background` with `once: true` (no `background` rule covers a
    repeating HTTP call — see [Rules in keploy.yml](./declared-rules.md)).
  - In Traffic Replay (in-cluster auto-replay and `keploy cloud replay`), an
    unrecorded background call made outside any test is refused and counted
    without failing a test.
- **Older recordings made before this release (`keploy test` and
  `keploy cloud replay` only):** recordings that have not gone through the
  two-pass auto-replay yet show an unrecorded **read** as a **warning** asking
  you to run auto-replay once (when the response still matches and all of the
  test's own recorded calls were made). Unrecorded writes, changed calls, and
  wrong responses still fail right away. Once auto-replay has run once, every
  never-recorded call fails the test. By contrast, `keploy mock replay` has no
  warning transition and fails the run on any unanswered dependency call by
  default. See
  [Exact matching by default](/concepts/versions-and-compatibility/#exact-matching-by-default).

## Serve a call to every test

Some HTTP calls are made once per process: your app fetches a token or reads a
shared setting, and keeps it. Only the test that ran first makes the call.
Replay another test alone, or in another order, and it makes the call with no
recording of it.

Declare such a call in `sessionCalls`, at the top level of your project's
`keploy.yml`, not under `mock:`:

```yaml
sessionCalls:
  - host: "auth.example.com"
    method: "POST"
    pathPrefix: "/oauth/token"
```

- `host` is required. Without a port it matches the host on any port, and with
  one only that port.
- `method` and `pathPrefix` narrow the entry. `pathPrefix` matches whole path
  segments: `/oauth` matches `/oauth/token`, not `/oauthx`.

[Session calls section](/docs/running-keploy/configuration-file/#session-calls-section)
has every rule of the keys.

Every test is served the call only from the start-up recording, and only when
the entry names the call exactly: its `method`, and its whole path as
`pathPrefix`. So your app must make the call outside every test, such as in
`TestMain`, when you record. An entry with no `method`, or with only a part of
the path, serves no start-up recording.

`keploy mock explain` prints each entry with the one call it names exactly, and
the start-up recording the entries serve.

## Read a miss's next step

An HTTP miss's `next:` line says what to do. The file it calls `keploy.yaml` is
your project's `keploy.yml`. Each hint ends with the command that records the
test again.

| The hint starts with                                                                                                                                           | Do this                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Each test is served the HTTP calls it recorded. If the application made this call outside every test (in TestMain or at start-up) and every test may make it` | If your app makes the call at start-up, add the exact entry the hint quotes. If a test makes it, record again with the command the hint names.       |
| `A keploy.yaml sessionCalls entry covers this call only by a path prefix or with no method.`                                                                   | Replace your entry with the exact one the hint quotes.                                                                                               |
| `keploy.yaml declares this call a session call, which serves a recording of it made outside every test (in TestMain or at start-up) to every test`             | The call was recorded inside another test, so the entry can't serve it. Record again with the command the hint names, so this test records the call. |

## Polls and consumers

A worker that polls while a test is open records its polls in that test. A test
is never answered from another test's recording. So a poll that a replay makes
in another test, or more often than the recording did, misses, and fails that
test like any other miss.

Keploy handles two kinds of poll for you by default:

- [Redis](./dependencies.md#redis): the blocking pop a worker was still
  waiting on when the recording ended stands for at most one pop at replay, in
  whichever test it comes.
- [Amazon SQS](./dependencies.md#amazon-sqs): a poll after every recorded one
  is answered as a poll that found no message, and no test fails because the
  consumer polled fewer times.

## See also

- [Notes for each dependency](./dependencies.md): what a replay does with each
  database and queue.
- [Times, dates and ids that change](./changing-values.md): values in a call
  that are new on every run.
- [Rules in keploy.yml](./declared-rules.md): name the calls your app makes
  after a test or on its own timer.
- [keploy.yml and keploy.lock](./keploy-yml-and-lock.md): the start-up entry
  of the lock.
- [Troubleshooting](../troubleshooting.md): what a failing record or replay
  prints, and how to fix it.
