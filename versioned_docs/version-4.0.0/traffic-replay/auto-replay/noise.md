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

Auto-replay learns noise by itself. It replays each new test against the same build, and marks the fields that differ. Common per-request headers such as `Date`, `X-Request-Id` and trace IDs are noise from the start.

List noise yourself when you already know which fields change and don't want to wait for auto-replay to learn them.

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

## Per endpoint noise

Needs k8s-proxy 3.8.28 or later. An older proxy drops these rules before they're saved.

Use it when a field is noise on one endpoint but meaningful on another. Click **Add endpoint**, then give:

- **The method** (optional) and **the path.** `{id}` in a path matches one segment, so `/orders/{id}` covers every order.
- **The field paths,** starting at the top of the body. That field and everything under it are ignored, on this endpoint only.

You can also define per-endpoint noise rules in `keploy.yml` (see [Endpoint noise](/running-keploy/configuration-file/#endpoint-noise)); `keploy.yml` rules apply before the Console's.

## Noise in requests is a different setting

All of the above is about your app's **responses**. When the **requests your app sends** to a dependency change on every call, the mock can't be matched. That's [Mock noise detection](/traffic-replay/auto-replay/mock-noise-detection/).

## In a manual replay

The **Run Replay** dialog has the same noise fields under **Advanced options**. See [Run a replay](/traffic-replay/run-a-replay/).
