---
id: noise
title: Noise fields
pagination_label: Noise fields
description: "Noise is the part of a response that changes on every call. How Keploy learns it, and how to list it yourself: for every test, for one test set, or for one endpoint."
keywords:
  - noise
  - global noise
  - per endpoint noise
  - ignore fields
---

**Noise** is any part of a response that is different on every call: a timestamp, a generated ID, a token. A replay compares each response with the recorded one, so without help those fields would fail every test. Marking a field as noise tells Keploy to **ignore it when comparing**.

## You often don't need to do anything

Auto-replay learns noise by itself. In Pass 1 it replays each new test against the same build and learns the fields whose values differ. In Pass 2 it replays the test again with that noise, and keeps the noise only if the test passes.

Some noise needs no learning:

- `X-Request-Id` is noise from the start.
- Response headers and JSON body fields recorded as a date or time in a common format, such as `Date`, are ignored.
- `ETag`, `Digest` and `Content-MD5` are ignored when the body differs only in fields that are already noise.
- Other request and correlation ID headers, trace headers (such as `traceparent` and `X-B3-TraceId`) and rate-limit counters are ignored when only their value changes. One that appears or disappears still fails the test.

So that noise doesn't hide a real change, some differences need your review. When the status code changes, a field is added or removed, or a protected header such as `Authorization` or a cookie changes, the test is filtered as unreplayable. See [Noise in How auto-replay works](/traffic-replay/auto-replay/how-it-works/#noise) for what Keploy learns.

List noise yourself when you already know which fields change, or when a test was filtered for a field or header you expect to change.

## Three places to set it

In **Start Recording**, step **Auto replay**, open **Advanced settings**, then **Noise options**.

| Scope        | Field                           | Example                       | Applies to                       |
| ------------ | ------------------------------- | ----------------------------- | -------------------------------- |
| Every test   | **Global noise: body fields**   | `data.timestamp`              | Every test's response body       |
| Every test   | **Global noise: headers**       | `Date`                        | Every test's response headers    |
| One test set | **Per test-set noise: body**    | `test-set-1: data.sessionId`  | That test set's response bodies  |
| One test set | **Per test-set noise: headers** | `test-set-1: Date`            | That test set's response headers |
| One endpoint | **Per endpoint noise**          | A field on `GET /orders/{id}` | That endpoint only               |

Separate entries with commas or new lines.

### Header entries match by part of the name

A global or per-test-set header entry matches **every header whose name contains it**, ignoring case. So give the most specific name you can, such as `X-Trace-Id` rather than `Id`.

These entries also apply to the **requests your app sends**: Keploy ignores the listed headers when it matches your app's outgoing calls to mocks.

## Per endpoint noise

Needs k8s-proxy 3.8.28 or later. An older proxy drops these rules before they're saved.

Use it when a field is noise on one endpoint but meaningful on another. Click **Add endpoint**, then give:

- **The method** (optional) and **the path.** `{id}` in a path matches one segment, so `/orders/{id}` covers every order.
- **The field paths,** starting at the top of the body. That field and everything under it are ignored, on this endpoint only. For an array that changes length, give the array's own path, such as `data.items`.

Set the rules for in-cluster auto-replay here, in the Console. Per-endpoint rules in `keploy.yml` (see [Endpoint noise](/running-keploy/configuration-file/#endpoint-noise)) apply to `keploy test` and to a local `keploy cloud replay`, where they apply before the Console's.

## Noise in requests is learned in Pass 1

All of the above is about your app's **responses**. For the **requests your app sends** to a dependency, Pass 1 automatically learns values that change on recorded calls — while a call that was never recorded anywhere is never learned as noise (Pass 1 rejects the test, and normal replay fails it even when the response still matches). See [Mock noise detection](/traffic-replay/auto-replay/mock-noise-detection/).

## Review the noise on a test

Open a test from the app's **Recordings** page, then its **Noise** tab. It lists each noise entry with its **Field**, **Where** it is (**Response header** or **Response body**) and its **Recorded value**.

- **Add noise** picks fields of the recorded response to ignore.
- Remove an entry to check that field again.
- A header Keploy learned by its value's shape shows **If it matches**: it's ignored only while its value keeps that shape. **Always** ignores it whatever its value.

Every change here is made on a Keploy branch. Auto-replay uses it once you [merge the branch](/developer/edit-test-data/#apply-your-changes-to-main). See [Add noise yourself](/traffic-replay/auto-replay/how-it-works/#add-noise-yourself).

In **Auto-Replay History**, a test whose noise Keploy learned shows **✨ Detected & fixed N noisy fields**. Hover it to see the fields.

## In a manual replay

The **Run Replay** dialog has the same noise fields under **Advanced options**. See [Run a replay](/traffic-replay/run-a-replay/).
