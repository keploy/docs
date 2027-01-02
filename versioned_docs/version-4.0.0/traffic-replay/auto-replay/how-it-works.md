---
id: how-it-works
title: How auto-replay works
sidebar_label: How auto-replay works
pagination_label: How auto-replay works
description: "What an auto-replay round does: the two passes, which mocks each test is served, background calls, how noise is learned, and how the replay pod is kept off your real dependencies. Plus what each result means and how to debug a test that didn't make the suite."
keywords:
  - auto replay
  - two passes
  - filtered
  - set aside
  - mock mapping
  - background calls
  - noise
  - network isolation
  - networkpolicy
---

Auto-replay runs each new test against the build it was recorded from, inside your cluster, and keeps the tests that replay cleanly. This page explains what a round does, so you can trust the suite it leaves and find out why a test didn't make it. For the settings, see [Auto-replay](/traffic-replay/auto-replay/).

## A round, step by step

A round takes the test sets that captured new tests since the previous round, and works through them one set at a time. For each set:

1. **Pass 1** replays every new test against all the mocks the set recorded. It notes which mocks each test used, learns noise, and **filters** the tests that fail for a reason noise can't explain — as well as any test that makes a call never recorded anywhere in the set, even if the response still matched.
2. **Curation.** Keploy builds a smaller mock pool from what the remaining tests used.
3. **Pass 2** replays the remaining tests on a **new replay pod**, against that smaller pool, with the noise Pass 1 learned. Its verdict is the one you see.
4. **Save.** Keploy stores the tests that passed Pass 2 and the mocks they used. They're the suite your pull requests are checked against.

A set finishes all four steps before the next set starts, so a problem in a later set doesn't undo the results of an earlier one.

Two passes need k8s-proxy 3.8.33 or later. To see which pass a test failed in, use k8s-proxy 3.9.0 or later, and Keploy CLI 3.10.0 or later for `keploy k8s status`.

## Why two passes

Keploy learns in one replay and checks in another. Pass 1 learns two things: which fields change on every call, and which mocks each test really uses (see [Which mocks a test gets](#which-mocks-a-test-gets)). Passing it isn't proof yet: the test had every recorded mock to hand, and its noise came from the very replay it's applied to. Pass 2 is the proof:

- **The test must pass again with the learned noise.** Pass 2 learns no noise from differences, so one that Pass 1's noise doesn't cover fails the test.
- **The saved mocks must be enough.** Pass 2 has only the mocks Keploy is about to save. If one that a test needs was pruned, the test fails here instead of in CI.
- **The test must pass on a cold app.** Pass 2 runs on a new pod, so your app starts from nothing, as it does in CI. An app that already ran Pass 1 has warm caches and skips calls it makes once per process, such as fetching a JWKS (the keys it checks tokens with). Without a cold start, those mocks would look unused, they'd be pruned, and the first replay in CI would fail.

The suite you get therefore replays on its own, the way `keploy cloud replay` runs it in CI.

### Pass 1

Pass 1 replays every new test of the set against the set's whole recorded mock pool. When a test makes an outgoing call that isn't among its own recorded calls, Pass 1 looks for it in the set's start-up and background recordings first and then once across the whole recording. If it is found in another test, Pass 1 updates the mapping so this test owns it.

A test that passes cleanly goes on to Pass 2. A test is **filtered (rejected)** in Pass 1 — even if the app still returned the expected response — whenever it makes a call that was **never recorded anywhere** in the set (not in any test, at start-up, or between tests); the rejection names that call, and nothing is learned as noise to excuse it.

A test whose response differs goes one of two ways:

- **Its outgoing calls all matched recorded mocks, and its differences are low-risk ones that Keploy can learn as noise,** such as a timestamp or a generated ID. Keploy learns the noise, and the test goes on to Pass 2 with it.
- **Otherwise the test is filtered.** That happens when:
  - the status code or `Content-Type` changed, the body changed from JSON to something else or became empty (or the reverse), or the response's shape changed (a field added or removed). The build is the one that was recorded, so any change of shape counts as high-risk;
  - one of the test's outgoing calls had no matching mock — including any call (read or write) that was never recorded anywhere in the set (see [When a test is missing a mock](#when-a-test-is-missing-a-mock));
  - your app didn't make, at replay, a call recorded under the test, and the response differs (see [When a recorded call isn't made](#when-a-recorded-call-isnt-made));
  - something Keploy keeps checking changed, such as a protected header (see [What Keploy keeps checking](#what-keploy-keeps-checking)).

Filtering a test is final for the round: the test isn't run again in Pass 2. It counts as failed, and keeps its Pass 1 reason so you can see why. It isn't deleted: pull-request runs skip it, and a [retry](#after-you-fix-the-cause) checks it again.

For every other test, Pass 2's verdict is the result.

### Between the passes

Keploy builds Pass 2's mock pool from:

- the mocks each remaining test used in Pass 1;
- the set's shared mocks: its start-up calls, its connection and configuration calls, and the [worker mocks](#at-replay) you marked;
- the mocks that only filtered tests used, in case another test needs the same call. A typical one is an HTTP token fetch that the app made while a test that was later filtered was running.

### Pass 2

Pass 2 replays only the tests that survived Pass 1, in the same order, on a new replay pod, against the curated pool, with Pass 1's noise applied.

- **A test that passes** is **Replayable**. If it needed the noise Pass 1 learned, it's still Replayable, and the Console marks it **✨ Detected & fixed N noisy fields**.
- **A test that fails** is **Unreplayable**, reported as failed in Pass 2. Most likely its response depends on state that an earlier test leaves in the app, or changes from run to run.

If no test of a set passes Pass 1, there's no Pass 2: every test of the set is filtered.

If your app crashes or stops during either pass, the set is reported as halted, and its tests run again in the next round. If it happens in the recording's last round, the set's tests are stored as **Not replayed**. Fix the crash, deploy the fix and record again. If the fix doesn't change the release your deployment runs, a [retry](#after-you-fix-the-cause) is enough.

### What's saved

The tests that passed Pass 2 become the set that `keploy cloud replay` runs in CI. Each test's entry in the set's mapping now lists the mocks it used in Pass 2. Keploy keeps those mocks, the set's start-up, configuration and connection mocks, and the worker mocks you marked. It prunes the mocks no verified test used, except recent ones while the recording still runs.

The calls your app made while it started in Pass 2 are saved as the set's start-up calls, so every later replay serves them.

### Which sets get two passes

Two passes run for newly recorded test sets, in the rounds during a recording and in the one when it stops, and when you retry a recording's auto-replay. These replay in a single pass:

- the [smart test set](/traffic-replay/record-traffic/record-config/#smart-test-set), when a round replays it;
- tests that a later round picks up after k8s-proxy restarts during a recording;
- a manual replay from the Console's **Run Replay**;
- `keploy cloud replay`.

### Replay pods during a round

Pass 2 needs a cold app, so a round doesn't keep one pod. The first set's Pass 1 runs on the round's first replay pod. Each later set's Pass 1, and every Pass 2, gets a new one: Keploy deletes the previous pod with its Service and NetworkPolicy, and creates a new `<deployment>-rpl-<suffix>` pod. On each new pod, it waits the [initial delay](/traffic-replay/auto-replay/initial-delay/) and for your app to start before it sends tests.

So `kubectl get pods -n keploy` shows the replay pod being replaced during a round, about twice per new test set. That's expected. If a new pod can't be created or reached, the round ends with an error, and the sets that already finished keep their results.

### The round's time limit

Both passes of every set, and starting your app on each new pod, count against one time limit per round: **45 minutes** by default. Change it with the Helm value `autoReplay.maxDuration`, from `1m` to `24h` (for example `90m`).

When a round runs out of time, the sets it finished keep their results. For the rest:

- **While the recording runs,** the set it was replaying, and the sets after it, are left for a later round.
- **In the recording's last round,** tests that Pass 2 already verified are kept, and filtered tests keep their reasons. The tests it didn't reach are stored as **Not replayed**, with a reason such as "Cut at 45m in pass 2". The **Recordings** page counts them under **Unreplayable**, and pull-request runs skip them, until a [retry](#after-you-fix-the-cause) verifies them.

## Which mocks a test gets

### While recording

Keploy records each outgoing call your app makes as a **mock**: a SQL query, a Redis command, an HTTP call to another service. It decides which test a call belongs to **by time**:

- A call made while the app was handling a captured request, between the request arriving and the response going out, is listed under that test in the test set's **mapping**.
- Calls the app makes while it starts are the set's **start-up calls**.
- A call made while no captured request was open is a **background call**. See [Background calls](#background-calls).

For example, while recording an orders service:

| The call                                                             | When the app made it                            | Where it goes                                                             |
| -------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------- |
| Opens its database connections, and fetches its feature flags        | Before the first request                        | The set's start-up calls                                                  |
| `SELECT ... FROM orders WHERE id = 42`, then `GET /rates` on pricing | While it handled `GET /orders/42`               | That test's entry in the mapping                                          |
| `PUT /v1/heartbeat` to a service registry, every 10 seconds          | Between two requests                            | The set's background calls                                                |
| `GET /.well-known/jwks.json`, once per process                       | While it handled the first request with a token | That first test's entry. To share it, make it a [worker mock](#at-replay) |

When requests overlap, Keploy lists the call under one of them. The recorded mapping is the starting point: Pass 1 measures which mocks each test really uses, and the saved mapping lists the ones it used in Pass 2.

### At replay

Each test is served:

- **its own mocks,** the ones its entry in the mapping lists. They're served only while that test runs, and aren't lent to other tests;
- **the set's start-up, connection and configuration calls,** served to every test, so your app can start in every replay pod;
- **the set's worker mocks,** served to every test, as often as needed. You make a mock a worker mock with **Mark as worker mock** or a [worker-mock rule](/traffic-replay/record-traffic/worker-mock-rules/).

Each test keeps its own mocks, so two tests that read the same row at different moments each get the answer they got while recording. For a call your app makes once per process, such as the JWKS fetch above, mark it as a worker mock, so that every test is served it.

### How a call is matched to a mock

When your app makes a call, Keploy uses exact matching (after applying learned and configured noise rules) across the mocks the test is served. What counts as an exact match depends on the protocol. For HTTP, Keploy compares the method, URL, headers, and body:

- Trace and request-signing headers, plus learned and user-configured noise fields, are normalized before exact comparison.
- Keploy does not serve an unverified nearest or fuzzy body match. During auto-replay, Keploy automatically learns request fields that legitimately vary between runs so exact matching continues to match on future replays.
- For older recordings created before this release, Keploy automatically runs a one-time learning pass on first replay so existing test suites keep working without a manual re-record (see [Exact matching by default](/concepts/versions-and-compatibility/#exact-matching-by-default)).

When a test makes the same HTTP call several times, it gets the recorded answers in the order they were recorded, then the last one again.

### When a test is missing a mock

How Keploy handles an outgoing call that was never recorded anywhere (not in any test, at start-up, or between tests) depends on the phase:

- **In Pass 1 of auto-replay:** Keploy looks for the call in the set's start-up and background recordings first and then once across the whole recording. If it was never recorded anywhere, Keploy **rejects (filters) the test** and names the call — **even if the app still returned the expected response**. Keploy learns no noise from that test and does not run it again in Pass 2.
- **In a normal replay** (such as `keploy cloud replay`, a manual replay, or `keploy test` on a set that has been through auto-replay): any call of a test that was never recorded anywhere — **whether a read or a write** — is refused and **the test fails as a new call**, naming the operation and its target, **even if the app still returns the same response**. Auto-replay has already sorted out tests with unrecorded calls, so hitting a never-recorded call in a normal replay means your app has changed and is making a new dependency call.
- **On older recordings made before this release:** sets that have not been through the two-pass auto-replay yet show an unrecorded **read** as a **warning** asking you to run auto-replay once, provided the response still matches and every call recorded under the test was made. Unrecorded writes, changed calls, and wrong responses still fail right away. Once auto-replay has run on the set, the full rule applies and every never-recorded call fails the test.

Two kinds of unanswered call don't fail a test: DNS lookups, which Keploy answers itself, and [background misses](#how-background-calls-are-replayed) from your app's own background work outside tests.

To see the calls, open the test on the app's **Recordings** page. Under **Why is this test unreplayable?**:

- **Outgoing calls during replay** lists each call the test made. A call that got a mock has a ✓, **Consumed** and **View Mock**. A call that got none has a ✗, and the **no mocks matched** chip shows too. The ✗ can offer one of:
  - **Mark as worker mock,** when the response's status code or shape changed as well;
  - **View Closest,** otherwise: the nearest recording, to compare the call with.
- **Mocks in request/response window,** when it's shown, lists the mocks recorded while the test ran: **Consumed**, or **Candidate** for one nothing used.

What to do depends on the call:

| The call                                                                                                                                                                                                            | What to do                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Made once per worker process (a JWKS, token or schema read), and recorded under another test                                                                                                                        | Make it a worker mock, with **Mark as worker mock** on the ✗. Or open the test set's **⋮** menu on the **Recordings** page, then **Worker mocks**, and search for the call. Mark one recorded copy, then [retry the auto-replay](#after-you-fix-the-cause). **Also save as a rule** makes later recordings mark it themselves. |
| Made on a timer, such as a poller or a heartbeat                                                                                                                                                                    | See [Background calls](#background-calls).                                                                                                                                                                                                                                                                                     |
| Never recorded: the **Mark as worker mock** dialog says "No recording of this call in this set"                                                                                                                     | Check [Capture loss warnings](/running-keploy/capture-loss/), then record again.                                                                                                                                                                                                                                               |
| A read that no recording in the set holds, because the app answered it from a cache it had filled before the recording started                                                                                      | Record from a fresh pod start, so the start-up capture holds the reads that fill the app's caches.                                                                                                                                                                                                                             |
| Recorded, but with a request body that differs in a value that changes on every call, such as a timestamp or a nonce. Compare it with **View Closest**, or with the copies the **Mark as worker mock** dialog lists | Check [Mock noise detection](/traffic-replay/auto-replay/mock-noise-detection/) or add explicit [Noise fields](/traffic-replay/auto-replay/noise/) and re-run auto-replay.                                                                                                                                                     |

Only an org admin marks a worker mock on main. Other members choose **Mark on a new branch**, for an admin to review and merge. A retry reads main, so retry after the merge.

### When a recorded call isn't made

Your app can also make fewer calls at replay than while recording: a cached value is still fresh, say, or a background call runs at another moment. The mock of such a call goes unused.

- **In Pass 1 of auto-replay:** if the response still matches the recording, an unused recorded call does not filter the test on its own. If the response differs, Keploy **learns no noise from the test**, and filters it.
- **In normal replay (`keploy test` and `keploy cloud replay`):** per-test dependency assertion is always on, so an expected per-test recorded call that was not made during the test fails the test.

The unused mock can be:

- **on any protocol,** one listed under the test in the mapping;
- **on gRPC, HTTP/2, Redis, Kafka, Memcached, Couchbase, ZooKeeper and Aerospike,** also one recorded while the test ran, if no test used it.

Look here when a test is filtered and its panel shows a ✓ on every call, or shows only **Filtered in pass 1 (not re-run)** and a line such as "response body mismatch".

Compare the recorded and replayed responses. If they differ only in values that change on every call, [add those fields as noise](#add-noise-yourself). With them ignored, the response matches, and the test passes.

### In CI

`keploy cloud replay` serves each test the mocks its mapping entry lists. A test with no entry, such as one that auto-replay filtered, is skipped. The CLI logs "Skipping tests with no mapping entry", and the skip reason starts with `no mapping entry:` and lists the steps to fix it: retry the auto-replay of the latest recording (k8s-proxy 3.8.40 or later), or record again; on a Keploy branch, bring the branch up to date with `keploy cloud branch-rebase`.

## Background calls

A **background call** is an outgoing call your app makes on its own, not because a request asked for it. For example: a heartbeat to a service registry every 10 seconds, a cache refresh, a queue poll, a scheduled cleanup query.

### How background calls are recorded

While recording, Keploy sorts every outgoing call it keeps into one of three groups:

| Group             | What's in it                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| **At boot**       | Calls made before the pod's first captured request, and configuration and connection calls                           |
| **In background** | Calls made while no captured request was open                                                                        |
| **In tests**      | Every other call, recorded with the request that was open when it ran. A timer call made during a request lands here |

The **Active recording** page shows these live, in the **Boot & background calls** card:

- **Calls kept:** the **In tests**, **At boot** and **In background** counts.
- **Boot capture:** the start-up calls captured, and whether each pod's start-up was captured.
- **Background calls:** the count by kind, a **Background calls/s** chart over the last minute, and the most frequent background calls with how often they repeat, such as `every 5s`.

### How background calls are replayed

Your app may make a background call more or fewer times at replay than while recording, for example because the replay ran faster. When it makes one that no mock answers, Keploy compares the request with the set's background recordings. It ignores noise, values read from the clock, and IDs the test created earlier in the run. If the request is the same as one of them, the miss is a **background miss**:

- It counts against no test, and is never given as a test's reason.
- It doesn't stop Keploy learning noise for the test it happened during.
- k8s-proxy logs it once per test set: "auto-replay: the app's background work made calls no recording was left to answer; ...".

The call itself gets Keploy's no-mock answer, such as an HTTP `502`, so you may see it in your app's logs.

Keploy recognises background misses on **HTTP, HTTP/2 and MongoDB**, and answers a **Kafka** consumer's idle polls, heartbeats and offset commits itself. For a background call on another protocol, such as MySQL, PostgreSQL, Redis or gRPC, make it a [worker mock](#handle-your-apps-background-calls).

### Handle your app's background calls

- **Record some idle time.** While recording, let the app sit idle between requests now and then, so its background calls are captured on their own. If a poll's request carries the current time, such as "changed in the last minute" as an epoch number, capture at least three, each in a different second, so that Keploy reads that value as the clock.
- **An HTTP poller or fire-and-forget call that fires a varying number of times:** add an [async egress lane](/traffic-replay/record-traffic/async-egress-lanes/).
- **A poller on another protocol that always gets the same answer,** such as a health check: mark it as a worker mock. Every test is then served it, as often as it asks.
- **A call made once per worker process:** mark it as a worker mock too.
- **A call you never want in a test,** such as a metrics or tracing export: keep it out of the recording with [telemetry passthrough](/traffic-replay/record-traffic/telemetry-passthrough/).

### Start-up calls

Before the first test, the replay waits the [initial delay](/traffic-replay/auto-replay/initial-delay/) and for your app to be ready. If a round ends before any test runs because start-up calls had no mocks, its reason includes `missing mocks before test 1`, then each call and its cause:

- "no recorded call to this host before the first test; not recorded at start-up, or the app called a different host than while recording". Record again from a pod start.
- "this host was recorded, but this request differs from every recorded one". The app put something into the request that differs in the replay pod. See [The replay environment](#the-replay-environment).

## Noise

**Noise** is a value that's different on every call: a timestamp, a generated ID, a trace ID, a token. Auto-replay handles it in layers.

### Built in

- **`X-Request-Id`** is noise from the start.
- **Dates and times.** A response header or JSON body field recorded as a date or time in a common format, such as the `Date` header or `"createdAt": "2026-03-01T09:30:00Z"`, is ignored.
- **Per-request response headers** are ignored when only their value changes and both the recorded and the replayed response carry them: `Request-Id`, `X-Correlation-Id`, `X-Runtime`, `X-Envoy-Upstream-Service-Time`, trace headers (`traceparent`, `tracestate`, `b3`, `X-B3-TraceId`, `X-B3-SpanId`, `X-B3-ParentSpanId`, `X-Datadog-Trace-Id`, `X-Datadog-Parent-Id`, `X-Amzn-Trace-Id`, `X-Cloud-Trace-Context`, `sentry-trace`, `grpc-trace-bin`, `grpc-server-stats-bin`) and rate-limit counters (`X-RateLimit-Remaining`, `X-RateLimit-Reset`, `X-Rate-Limit-Remaining`, `X-Rate-Limit-Reset`, `RateLimit-Remaining`, `RateLimit-Reset`). One that appears or disappears still fails the test: a service that stops sending `traceparent` has really changed. If you wrote a regex noise entry for one of these headers, your regex applies instead.
- **`Content-Length`** is ignored when the bodies match, noise aside.
- **`ETag`**, **`Digest`** and **`Content-MD5`**, which servers compute from the body, are ignored when the bodies differ only in fields that are already noise.

### Learned in Pass 1, checked in Pass 2

When a test fails Pass 1 with only low-risk differences, Keploy saves the fields that changed as noise on that test. Pass 2 replays the test with that noise. The noise is kept only if the test passes there.

Keploy learns:

- **A changed value in a JSON or gRPC body,** such as `data.createdAt`, `order.id` or the `accessToken` in a login response.
- **A changed response header** (or gRPC metadata) when both responses carry it and both values have the same strict shape: a UUID, a W3C `traceparent`, 16, 32 or 64 hex digits, an RFC 3339 time, an HTTP date, a ULID, or one of these after a fixed prefix. The header is then ignored only while its value keeps that shape. This needs k8s-proxy 3.9.0 or later.

#### What Keploy keeps checking

So that noise doesn't hide a real change, Keploy keeps checking these. When one of them differs, it filters the test for you to review:

- a changed status code or `Content-Type`, or a body that changed from JSON to something else or became empty (or the reverse);
- a field added or removed, a value that changed type, or an array that changed length;
- a header that only one of the two responses carries;
- a **protected header**: credentials and cookies (`Authorization`, `Cookie`, `Set-Cookie`); any header whose name contains a word such as `token`, `auth`, `session`, `secret`, `password`, `credential`, `signature`, `private`, `jwt` or `bearer`; headers that describe the body, such as `Content-Type` and `Content-Encoding`; other standard HTTP headers such as `Cache-Control`; headers starting with `X-Amz-`, `grpc-` or `Keploy`; and any header whose value is a JWT;
- a value your own regex noise entry no longer matches. Keploy never widens a pattern you wrote.

Keploy learns noise from a test that has none of these differences and made the same calls as while recording (see [When a test is missing a mock](#when-a-test-is-missing-a-mock) and [When a recorded call isn't made](#when-a-recorded-call-isnt-made)).

It learns noise when the round runs your app with the configuration the set was recorded with. After you change your app's configuration, record again.

**Keploy learns noise for a test in the first round that judges it.** A field that starts changing later fails the test, so you get to see it. If that field really is noise, [add it yourself](#add-noise-yourself).

### Time

**Freeze time**, on by default, sets your app's clock to each test's recorded request time, then lets it run. While the clock is frozen, auto-replay also looks for times the response made while the request ran, such as a JWT issued then or an epoch number in seconds. It saves those fields as noise even when the test passes, so that a replay that crosses into the next second doesn't fail the test. See [Time freezing](/traffic-replay/auto-replay/time-freezing/).

### Noise in outgoing calls

All of the above is about your app's **responses**. Values that change in the **requests your app sends** to its dependencies are learned automatically during auto-replay; see [Mock noise detection](/traffic-replay/auto-replay/mock-noise-detection/).

### Review and change noise

- **Auto-Replay History:** a test whose noise Keploy learned shows **✨ Detected & fixed N noisy fields**. Hover it for the fields.
- **The test's Noise tab:** open a test from the app's **Recordings** page. The **Noise** tab lists each entry with its **Field**, **Where** (**Response header** or **Response body**) and **Recorded value**. Remove an entry to check that field again, or click **Add noise** to pick fields of the recorded response. A header learned by its shape shows **If it matches**; **Always** ignores the header whatever its value. Every change you make here goes on a Keploy branch: see [Add noise yourself](#add-noise-yourself).
- **For the whole app:** **Noise options** in **Start Recording**. See [Noise fields](/traffic-replay/auto-replay/noise/).

Auto-replay uses the noise saved in the Console and on each test. Noise in `keploy.yml` is for `keploy test` and a local `keploy cloud replay`.

### Add noise yourself

When a test is unreplayable only because of a field that really does change on every call, add that field as noise. You can:

- **List the field and record again.** In **Start Recording**, add it under [Noise options](/traffic-replay/auto-replay/noise/#three-places-to-set-it): **Per endpoint noise** for a body field, **Global noise: headers** for a header. The new recording's tests are replayed with it. For an array that changes length, list the array's own path, such as `data.items`: everything under it is ignored. For a JSON API that sends an `ETag`, as Express does by default, list `ETag` too: Keploy then learns the body fields itself.
- **Add it to the test you already have.** Edits to a test are made on a Keploy branch, and auto-replay uses them once the branch is merged:
  1. In the test's **Noise** tab, click **Add noise** and pick the field. If you're on main, **Create a branch to continue** opens first.
  2. [Commit, review and merge the branch](/developer/fix-failing-tests/#commit-review-and-merge).
  3. [Retry the auto-replay](#after-you-fix-the-cause).

## Network isolation

Two layers keep a replay off your real databases and services:

1. **The Keploy agent** runs in the replay pod, catches the TCP connections and DNS lookups your app makes, and answers them from the mocks. A call with no mock fails; it isn't sent to the real service.
2. **A NetworkPolicy for each replay pod.** Before it creates a replay pod, k8s-proxy creates a NetworkPolicy named `<pod>-deny-egress`. It selects only that pod, and allows no outgoing traffic except DNS (port 53, UDP and TCP).

While a round runs, `kubectl get networkpolicy -n keploy` lists it, such as `orders-rpl-212fb4-deny-egress`.

:::warning Use a network plugin that enforces NetworkPolicy
Your cluster's network plugin is what enforces a NetworkPolicy. Use one that enforces it from the moment a pod starts, such as Calico or Cilium, so a replay can't reach your real services. On Amazon EKS, use Calico or Cilium, or set the VPC CNI's network policy enforcing mode to `strict`. Then [confirm it's enforced](#confirm-networkpolicy-is-enforced).
:::

**Keep other policies off replay pods.** NetworkPolicies add up: one that selects every pod in a namespace and allows egress allows it for the replay pods there too. If your replay pods run in your app's namespace, make your own policies select your app's pods by label.

**If the policy can't be created,** Keploy doesn't create the pod, and the round fails with an error that names the network policy. Check for an admission policy that refuses it, and that k8s-proxy's ServiceAccount still has the permission the chart gives it to create NetworkPolicies there.

When a replay pod has to be force-deleted, Keploy keeps its NetworkPolicy for 15 more minutes, marked with the annotation `keploy.io/np-hold-until`, because its containers may still be running on an unreachable node. Otherwise the pod, its Service, its NetworkPolicy and its copied config are deleted when the replay ends.

### Confirm NetworkPolicy is enforced

Do this once per cluster, before your first replay. Connect from one throwaway pod to another, then again under a NetworkPolicy that denies all egress:

```bash
kubectl create namespace np-check
kubectl -n np-check run server --image=busybox:1.36 -- sh -c 'echo ok > /tmp/index.html && httpd -f -p 8080 -h /tmp'
kubectl -n np-check run client --image=busybox:1.36 -- sleep 600
kubectl -n np-check wait --for=condition=Ready pod --all --timeout=60s
SERVER=$(kubectl -n np-check get pod server -o jsonpath='{.status.podIP}')

# Without a policy
kubectl -n np-check exec client -- wget -qO- -T 5 "http://$SERVER:8080"

kubectl -n np-check apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-egress
spec:
  podSelector:
    matchLabels:
      run: client
  policyTypes: [Egress]
EOF
sleep 10

# With one that denies all egress
kubectl -n np-check exec client -- wget -qO- -T 5 "http://$SERVER:8080"

kubectl delete namespace np-check
```

The first `wget` prints `ok`. If the second one fails, for example with `download timed out` or `Connection refused`, your cluster enforces NetworkPolicy. If it prints `ok` too, turn on enforcement in your network plugin before you replay.

### DNS

The agent answers DNS lookups with the answers recorded for them. A lookup with no recorded answer goes to the cluster's DNS only when the name is under the cluster domain, such as `*.svc.cluster.local`. Keploy answers any other name itself; your node's and public resolvers aren't asked. A DNS miss never counts against a test.

When the replay pod runs in another namespace than your app, it gets the DNS search list of your app's namespace. A bare service name such as `auth` then resolves to the same name it did while recording.

## The replay environment

A replay pod is built from what was captured when you recorded: the Deployment, the pod, and the ConfigMaps and Secrets the pod used. Copies of that config are placed next to the replay pod and deleted with it. If a round warns "replayed with live config: this recording has no captured config", record again to capture it.

A few things differ from your running pod, on purpose:

- **Environment variables** include those a webhook added to your app's own pod, so keep a pod of your app running when a round starts. Left out are Keploy's own variables, and any a webhook added that load code into the process as it starts, such as `LD_PRELOAD`, `NODE_OPTIONS`, `PYTHONPATH`, `RUBYOPT`, `DOTNET_STARTUP_HOOKS`, `CORECLR_PROFILER`, `_JAVA_OPTIONS`, and JVM agents in `JAVA_TOOL_OPTIONS` (other JVM flags stay). So an APM agent that a webhook injects doesn't run in replay pods. To add or override a variable, use **Environment variables** in [Advanced settings](/traffic-replay/auto-replay/advanced-settings/).
- **Pod facts from the Downward API:** labels, annotations, namespace and ServiceAccount name keep their recorded values, so your app still sees its own namespace. Pod name, UID, IP and node are the replay pod's own.
- **The hostname** is the deployment's name, such as `orders`, unless the pod spec sets one.
- **Labels and annotations:** the replay pod gets fresh labels and none of your app's annotations, except AppArmor and seccomp ones, and Keploy sets `sidecar.istio.io/inject: "false"`. So your app's Services never send it traffic, and annotation-driven injectors (Istio, Vault, Linkerd, Kuma, OpenTelemetry, Jaeger, App Mesh) leave it alone. If a validating admission policy requires an annotation on every pod, keep it with the Helm value `replay.preserveAnnotations`.
- **Init containers:** Keploy keeps the ones that write to a volume your app mounts, such as one that builds a config file or a certificate bundle, and leaves out the rest, such as one that waits for a database. Make sure the ones it keeps don't need the network: see [A replay pod is stuck in Init](#a-replay-pod-is-stuck-in-init).
- **Sidecars:** your app's own sidecars are left out, except one that writes to a volume your app mounts **read-only**. If your app needs the files a sidecar writes, set `readOnly: true` on your app container's mount of that volume, and record again. If the sidecar fetches those files over the network, put them in a ConfigMap or Secret instead, which Keploy copies for the replay pod.
- **ServiceAccount:** in another namespace than your app's, the replay pod runs as `k8s-proxy-replay` (for the Helm release name `k8s-proxy`), which is bound to no role. It mounts a token only if your app's pod does. It doesn't use your app's cloud identity: if your app's image is pulled with it, see [Where it runs](/traffic-replay/auto-replay/#where-it-runs).
- **Scheduling:** the replay pod copies your app's node selectors, affinity and tolerations. To drop them for replay pods, use [Replay scheduling](/traffic-replay/connect-cluster/cluster-settings/#replay-scheduling).

Auto-replay also saves the recorded pod's identity: its name, hostname, namespace, IP, node, zone, labels, annotations and environment, with secrets left out. When a call or a response differs from the recording only by one of those values, for example the recorded pod's name where the replay pod's name now appears, auto-replay excuses the difference: the mock still matches, and the test isn't failed. The same goes for an environment value that a webhook in the replay namespace rewrote; the test then counts as one with noise, and the field is labelled `(admission-rewritten env: NAME)`.

### A replay pod is stuck in Init

`kubectl get pods -n keploy` shows the replay pod at `Init:0/2` or `Init:CrashLoopBackOff`, and the round fails because the pod never became ready. A common cause is an init container of your app that needs the network, for example to download a file or fetch a secret: the NetworkPolicy blocks it. `kubectl logs -n keploy <pod> -c <init-container>` shows what it's waiting for.

Give your app the file another way: put it in a ConfigMap or Secret, which Keploy copies for the replay pod, or have the app fetch it itself as it starts, so that the call is recorded and mocked. Then record again.

## What you see in the results

| Where                         | What it shows                                                                                                                                                                                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Active auto replay** page   | **Pass 1 of 2** or **Pass 2 of 2** on the set that's running, and **Pass 1 of 2: checking N cases**. Once Pass 2 starts, the filtered tests are grouped under **Failed in pass 1 (filtered, not re-run) · N**. The **Unreplayable** count adds **incl. N filtered in pass 1** |
| **Auto-Replay History**       | Each run's tests, with a **Failed in pass 1 (filtered, not re-run) · N** group per test set, and **✨ Detected & fixed N noisy fields** on tests whose noise was learned                                                                                                      |
| A test's details              | **Filtered in pass 1 · not re-run** on a filtered test, with its Pass 1 reason. Its replayed response is labelled **Pass 1 response (whole recorded mock pool)**                                                                                                              |
| The app's **Recordings** page | **Replayable**, **Bugs** and **Unreplayable** per release. **Bugs** are tests where Keploy answered every outgoing call (or there were none) but the response changed. **Replayable** here includes tests no round has replayed yet                                           |
| `keploy k8s status`           | `Latest auto-replay: 8 of 10 passed, 2 failed, with changing fields auto-detected and ignored in 3 (1 of the failed failed pass 1 and were filtered, not re-run).`, then `Failed in pass 1 (filtered, not re-run): ...` and `Failed in pass 2: ...`                           |

**Replayable** includes the tests whose noise Keploy learned.

## Debug a test that didn't make the suite

1. **Read the reason.** Open the test on the app's **Recordings** page. The panel **Why is this test unreplayable?** (or **Why did this test fail?**, for one counted under **Bugs**) has a title. A test filtered in Pass 1 always has the first one:

   | Title                                     | Means                                                                                                                             | Next step                                                                                                                                               |
   | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | **Filtered in pass 1 (not re-run)**       | It failed Pass 1. The line below the title says what differed                                                                     | Read the chips and the calls (step 2). If there are none, [When a recorded call isn't made](#when-a-recorded-call-isnt-made)                            |
   | **Not replayed**                          | No round saved a verdict for it, for example because the last round [ran out of time](#the-rounds-time-limit) or your app crashed | [Retry the auto-replay](#after-you-fix-the-cause), or record again if the panel says to. After a crash, see [Pass 2](#pass-2)                           |
   | **Unmatched dependency call**             | The app made a call no mock answered                                                                                              | [When a test is missing a mock](#when-a-test-is-missing-a-mock). If no call has a ✗, [When a recorded call isn't made](#when-a-recorded-call-isnt-made) |
   | **Minor differences**                     | Small differences in the response                                                                                                 | If they change on every call, [add them as noise](#add-noise-yourself). See [What Keploy keeps checking](#what-keploy-keeps-checking)                   |
   | **App didn't respond in time**            | The app didn't answer within the initial delay and API timeout                                                                    | Raise the [initial delay](/traffic-replay/auto-replay/initial-delay/) or the [API timeout](/traffic-replay/auto-replay/api-timeout/)                    |
   | **Unsupported dependency**                | Keploy needs to add this call's protocol                                                                                          | Send the debug bundle to Keploy support                                                                                                                 |
   | **Likely app behavior change**            | Every call was answered (or there were none), but the response changed                                                            | Check whether the endpoint depends on state from earlier requests, or on values that differ between runs                                                |
   | **Recording out of date**                 | The app didn't make a call recorded under the test                                                                                | [When a recorded call isn't made](#when-a-recorded-call-isnt-made), or record again                                                                     |
   | **Response mismatch** or **Unreplayable** | The response differed from the recording                                                                                          | Compare the recorded and replayed responses (step 2)                                                                                                    |

   A test that passed Pass 1 and failed Pass 2, listed under `Failed in pass 2` in `keploy k8s status`, most likely depends on state that an earlier test leaves in your app. See [Pass 2](#pass-2).

2. **Read the chips and the calls.** The chips under the title say what differed:

   | Chip                                                                                | Where to look                                                                                                                                                                                                  |
   | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | **no mocks matched**                                                                | [When a test is missing a mock](#when-a-test-is-missing-a-mock). Start here: a missing mock often causes the other differences too. If the call is a background one, see [Background calls](#background-calls) |
   | **status code differs**, **response structure differs**, **new fields in response** | Compare the recorded and replayed responses. A replayed error page usually means the app couldn't get something it needed                                                                                      |
   | **headers differ**, **same structure, values differ**                               | If the values change on every call, [add them as noise](#add-noise-yourself)                                                                                                                                   |

   **Outgoing calls during replay** and **Mocks in request/response window** show what the test called, and what was recorded while it ran. On a test filtered in Pass 1, a panel with no chips and no calls usually means that [a recorded call wasn't made](#when-a-recorded-call-isnt-made).

3. **Reproduce it on your machine.** **Download Failure Snapshot**, then **Copy debug command**, gives you a `keploy debug failures` command that downloads the failing test, the mocks it matched and the mocks around it. See [Reproduce a failure on your machine](/traffic-replay/troubleshooting/#reproduce-a-failure-on-your-machine).
4. **Get a debug bundle** for Keploy support. See [Debug bundles](/traffic-replay/troubleshooting/#debug-bundles).
5. **Read the k8s-proxy logs** in the cluster's **Logs** tab. They name background misses, rounds cut by the time limit, and why a replay pod couldn't start.

### After you fix the cause

Record again, or check the latest recording again: **Retry auto-replay** in the recording's **⋮** menu on the **Recordings** page, or, as an org admin:

```bash
keploy k8s autoreplay retry --app shop.orders
```

A retry judges every test of the recording again, in two passes, from every mock the set recorded: mocks that an earlier round pruned are there again.

Before you retry:

- **Keep the recorded release deployed.** Retry the deployment's latest recording while the deployment still runs the release (image tag) it was recorded on, and isn't being recorded or replayed. After you deploy another release, record again.
- **Merge your Keploy branch.** A retry replays main, so worker mocks and noise on a branch count once it's merged.
- **Add any noise the test still needs.** If the response also has fields that change on every call, [add them as noise](#add-noise-yourself) first, or record again and Keploy learns them.

## Related

- [Auto-replay](/traffic-replay/auto-replay/): when rounds run and their settings.
- [Read results](/traffic-replay/auto-replay/results/)
- [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/)
- [Noise fields](/traffic-replay/auto-replay/noise/)
- [Worker-mock rules](/traffic-replay/record-traffic/worker-mock-rules/)
- [Async egress lanes](/traffic-replay/record-traffic/async-egress-lanes/)
