---
id: static-deduplication
title: Static Deduplication
sidebar_label: Static deduplication
description: "Static deduplication drops repeated requests while Keploy records, so only distinct request shapes become test cases. It's on by default for a Kubernetes recording. Custom dedup fields keep requests that differ only in a value you care about."
tags:
  - deduplication
  - recording
  - schema
  - live recording
keywords:
  - static dedup
  - static-dedup
  - schema deduplication
  - custom dedup fields
  - recording dedup
  - dedup stats
  - openapi enum
  - schema enum generation
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

Static deduplication drops repeated requests while Keploy records, so only distinct request shapes become test cases. A busy endpoint then adds a few tests to the suite, not thousands of copies.

## In Traffic Replay

**On by default.** In **Start Recording**, step **Record config**, the **Static deduplication** switch is on. A recording started from the CLI uses the deployment's saved settings, and turns static deduplication on when nothing is saved.

- The **Active recording** page shows how many requests it dropped.
- Once a deployment has recorded tests, the same step lets you pick **custom dedup fields**: the fields that decide what counts as a duplicate. See [Keep value-distinct requests](#keep-value-distinct-requests-with-custom-dedup-fields).
- Turning on [Dynamic deduplication](/docs/traffic-replay/record-traffic/dynamic-deduplication/) turns static deduplication off, and the other way round.

## Why use static deduplication

In high-traffic environments, the same request shape repeats thousands of times a minute. Recording every copy inflates your test suite, uses storage and hides the interesting edge cases.

Static deduplication filters this at the source. While a recording runs, the Keploy agent computes a **schema signature** for each captured request and response, and drops copies of a signature it has already kept enough of in this recording.

[Dynamic deduplication](/docs/keploy-cloud/deduplication/) runs _after_ a replay and removes tests that add no code coverage. Static deduplication runs _during_ recording and compares schemas, so:

- It works on any stack, with no coverage instrumentation and no rebuild of your app.
- It costs one hash per request.
- Duplicate traffic is never written to storage.

## How the schema signature is built

For every captured request and response, the agent hashes:

1. **HTTP method.**
2. **Normalized URL path.** Numeric IDs, UUIDs and path segments longer than 20 characters are replaced with `{id}`. For example, `/orders/42`, `/orders/550e8400-e29b-41d4-a716-446655440000` and `/orders/507f1f77bcf86cd799439011` count as the same endpoint. Short strings such as `/orders/abc123` are not treated as IDs.
3. **Sorted request header names** (names only, not values), excluding volatile transport, proxy, tracing, cache, CDN, `User-Agent`, server/timing (`Server`, `Server-Timing`, `X-Powered-By`, `X-Runtime`, `X-Response-Time`), rate-limit and retry (`Retry-After`, `X-RateLimit-*`, `RateLimit-*`), and transport-security/reporting (`Strict-Transport-Security`, `NEL`, `Report-To`, `Alt-Svc`) headers. Authentication and credential header names (such as `Authorization`, `Cookie`, `X-Api-Key`, and `X-Sentry-Auth`) and behavior-changing controls (such as `Accept-Encoding` and `Content-Encoding`) are kept in the signature.
4. **Response status code.**
5. **Sorted response header names** (names only, not values), excluding the same volatile transport, proxy, tracing, cache, CDN, `User-Agent`, server/timing (`Server`, `Server-Timing`, `X-Powered-By`, `X-Runtime`, `X-Response-Time`), rate-limit and retry (`Retry-After`, `X-RateLimit-*`, `RateLimit-*`), and transport-security/reporting (`Strict-Transport-Security`, `NEL`, `Report-To`, `Alt-Svc`) headers while keeping behavior-changing controls such as `Content-Encoding`.
6. **Request and response body schema hashes.** For JSON bodies, the agent records each field's type (`string`, `number` unifying integers and floats, `boolean`, `object`, `null`, or an array of one of those), whatever order the fields come in. So `{"a":1,"b":"x"}` and `{"b":"y","a":2.5}` produce the same signature, while `{"a":1}` and `{"a":"1"}` do not.
   - **Response `omitempty` parity:** In response bodies, `null`, empty arrays (`[]`), and empty objects (`{}`) are treated as equivalent to an absent field when the enclosing object has at least one non-empty field. Objects whose fields are all empty still preserve their sorted key names (including when nested beside non-empty siblings), so empty-result RPC, REST envelope, and GraphQL operations such as `{"data":{"opA":[]}}` vs `{"data":{"opB":[]}}` or `{"jsonrpc":"2.0","id":1,"result":{"opA":[]}}` remain distinct from each other and from `{}`. Request bodies keep `null`, `[]`, and `{}` distinct from omitted fields so JSON Merge Patch (`{"email":null}`) and explicit-clear updates (`{"roles":[]}`) remain separate.
   - **Dynamic object keys:** JSON object keys matching runtime identifiers (UUIDs, 24-character hex IDs, numeric IDs, prefixed IDs, ISO dates or timestamps, IPv4 addresses, URLs or paths, or Kubernetes pod names) collapse to `{id}`, while fixed struct field names remain distinct.
   - **GraphQL operations:** GraphQL requests append an operation fingerprint derived from JSON `query` bodies, persisted/APQ JSON bodies (`operationName` and/or `extensions.persistedQuery.sha256Hash`), `GET` query parameters (`query`, `operationName`, `extensions`), or raw `application/graphql` bodies so distinct operations on the same endpoint keep separate signatures.

## How many requests Keploy keeps

For each signature, Keploy keeps up to 3 requests by default (1 to 10), each one a request whose shape no kept request matches. Request-shape comparison ignores volatile transport, proxy, tracing, `User-Agent`, and rate-limit header values, credential header values, and the values of the following JSON leaf field names (matched case-insensitively with `_` and `-` ignored): `capturedAt`, `clientTime`, `correlationId`, `emittedAt`, `epochMs`, `epochSec`, `heartbeatAt`, `idempotencyKey`, `lastCaptureAt`, `lastCaptureAtMs`, `lastHeartbeat`, `logTraceId`, `nonce`, `observedAt`, `recordedAt`, `requestId`, `sampleSeq`, `sentAt`, `serverTime`, `spanId`, `timestamp`, `timeUnix`, `traceId`, `unixMs`, and `unixNano`, while preserving header and field presence. Keeping more than one means a schema keeps its coverage if one of its tests is rejected later. Set it to 1 to keep only the first request of each schema.

## Keep value-distinct requests with custom dedup fields

Marking request or response fields as custom dedup fields does two things during a recording:

1. **Sharper signatures.** Values of those fields are added to the signature, so two requests with the same shape but different values in a marked field stay as separate test cases.
2. **Enum values in the schema.** When auto-replay generates the OpenAPI document for the recorded service, the distinct values seen for each marked field appear as an `enum` on that property.

### Mark fields

Each entry names an endpoint (its method, path and status code) and the fields to add to the signature. In the Console, add them in **Record config** once the deployment has recorded tests. A change applies from the next recording.

Field path rules:

- `request.X`: find `X` (dot notation) in the request body.
- `response.X`: find it in the response body.
- `X` alone: try the request body first, then the response body.
- Paths use the same `{id}` normalization as the signature, so `/products/42` in traffic matches `/products/{id}`. Methods match case-insensitively.

### What ends up in the schema

Suppose the recording captures these `GET /products/{id}` responses:

```text
GET /products/1   -> { "name": "...", "price": ..., "product_id": "1"   }
GET /products/42  -> { "name": "...", "price": ..., "product_id": "42"  }
GET /products/999 -> { "name": "...", "price": ..., "product_id": "999" }
```

After auto-replay, the OpenAPI document Keploy generates lists every distinct value of the marked field:

```json
"GetProducts200Response": {
  "properties": {
    "name":  { "type": "string" },
    "price": { "type": "number" },
    "product_id": {
      "enum": ["1", "42", "999"],
      "type": "string"
    }
  },
  "type": "object"
}
```

Without the custom dedup field, the property is `"product_id": { "type": "string" }`: the type is right, but the set of values is lost. The **Schemas** section of the Keploy console shows the same document, so you see the enum values there too.

## When to use it

- **Live traffic capture in production or pre-production.** Recording a busy service without deduplication produces many nearly identical tests.
- **Noisy background jobs.** Cron pings, health checks and retries collapse to a few tests each.
- **Services you can't rebuild with coverage**, such as polyglot services, third-party images or read-only runtimes. Coverage-based deduplication needs language-specific setup; static deduplication does not.

To skip known traffic such as `/health` entirely, use [recording filters](/docs/running-keploy/recording-filters/) instead.

## Outside the Console

- **The `keploy` CLI on your machine.** Static deduplication is off by default for `keploy record`. Turn it on with `--static-dedup`, set how many requests each schema keeps with `--dedup-keep`, and pass custom dedup fields as JSON with `--custom-dedup-fields`. See [`keploy record`](/docs/running-keploy/cli-commands/#record) and the `record.static-dedup` and `dedup.keep` keys in the [configuration file](/docs/running-keploy/configuration-file/).
- **The k8s-proxy REST API.** Set `record_config.static_dedup` and `record_config.custom_dedup_fields` when you start a recording. See the [Kubernetes Proxy REST API](/docs/running-keploy/k8s-proxy-api/).

## Related

- [Dynamic deduplication with the CLI](/docs/keploy-cloud/deduplication/): remove tests that add no code coverage, after a replay, with `keploy dedup`.
- [Recording filters](/docs/running-keploy/recording-filters/): exclude traffic before it is recorded.
- [Configuration file](/docs/running-keploy/configuration-file/): all `keploy.yml` keys.
