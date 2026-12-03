---
id: static-deduplication
title: Static Deduplication
sidebar_label: Static deduplication
description: Drop schema-identical live traffic at record time so only distinct request shapes become test cases. Mark fields with custom-dedup-fields to keep value-distinct traffic and surface observed values as enums in the generated OpenAPI schema.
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

<ProductTier tiers="Enterprise" offerings="Self-Hosted, Dedicated" />

Static deduplication drops repeated requests while Keploy records, so only distinct request shapes become test cases. Use it when you record live traffic in which the same request repeats many times.

## Why use static deduplication

In high-traffic environments, the same request shape repeats thousands of times a minute. Recording every copy inflates your test suite, uses storage and hides the interesting edge cases.

Static deduplication filters this at the source. While a recording runs, the Keploy agent computes a **schema signature** for each captured request and response, and drops copies of a signature it has already kept enough of in this session.

[Coverage-based deduplication](/docs/keploy-cloud/deduplication/) runs _after_ a replay and removes tests that add no code coverage. Static deduplication runs _during_ recording and compares schemas, so:

- It works on any stack, with no coverage instrumentation and no rebuild of your app.
- It costs one hash per request.
- Duplicate traffic is never written to storage.

## How the schema signature is built

For every captured request and response, the agent hashes:

1. **HTTP method.**
2. **Normalized URL path.** Numeric IDs, UUIDs and path segments longer than 20 characters are replaced with `{id}`. For example, `/orders/42`, `/orders/550e8400-e29b-41d4-a716-446655440000` and `/orders/507f1f77bcf86cd799439011` count as the same endpoint. Short strings such as `/orders/abc123` are not treated as IDs.
3. **Sorted request header names** (names only, not values).
4. **Response status code.**
5. **Sorted response header names.**
6. **Request and response body schema hashes.** For JSON bodies, the agent infers each field's type (`S`, `I`, `F`, `B`, `O`, `N`, or `AS`/`AI`/`AF`/`AB`/`AO`/`AN` for arrays) and combines them in an order-independent way. So `{"a":1,"b":"x"}` and `{"b":"y","a":2}` produce the same signature, but `{"a":1}` and `{"a":"1"}` do not.

## How many requests Keploy keeps

For each signature, Keploy keeps up to `--dedup-keep` requests (1 to 10, default `3`), each one a request that no kept request matches (volatile headers aside). Keeping more than one means a schema keeps its coverage if one of its tests is rejected later. Set it to `1` to keep only the first request of each schema. In `keploy.yml`, the key is `dedup.keep`.

## Turn on static deduplication

Pick the flow that matches how you run Keploy.

### Keploy CLI

Add `--static-dedup` to `keploy record`:

```bash
keploy record -c "docker compose up" --container-name orders-api --static-dedup
```

Or set it in `keploy.yml`:

```yaml
record:
  static-dedup: true
```

When recording stops, the `recording complete` log line shows `tcs_suppressed_total`: the number of requests static deduplication dropped.

:::note
In a test with CLI 3.9.31 on macOS, with the app running natively, `--static-dedup` kept all 10 of 10 requests (`tcs_suppressed_total: 0`), including repeats of the same request. If you see the same, check `tcs_suppressed_total` and use the Kubernetes flow below.
:::

### Kubernetes Proxy

When you start recordings through the Kubernetes Proxy REST API, set `static_dedup: true` in the `record_config` block of `POST /record/start`:

```bash
curl -s -X POST "$PROXY/record/start" \
  -H "Authorization: Bearer $K8S_PROXY_SHARED_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "namespace": "default",
    "deployment": "orders-api",
    "podsCount": 3,
    "clusterId": "<cluster-id>",
    "record_config": { "static_dedup": true }
  }'
```

## Keep value-distinct requests with custom dedup fields

Marking request or response fields as custom dedup fields does two things during a recording:

1. **Sharper signatures.** Values of those fields are added to the signature, so two requests with the same shape but different values in a marked field stay as separate test cases.
2. **Enum values in the schema.** When auto-replay generates the OpenAPI document for the recorded service, the distinct values seen for each marked field appear as an `enum` on that property.

### Mark fields

Pass the fields as JSON with `--custom-dedup-fields` on `keploy record`:

```bash
keploy record --static-dedup \
  --custom-dedup-fields='[{"method":"GET","path":"/products/{id}","statusCode":200,"fields":["response.product_id"]}]' \
  -c "docker compose up"
```

Each entry has `method`, `path`, `statusCode` and `fields`. For Kubernetes Proxy recordings, send the same list in `record_config.custom_dedup_fields` on `POST /record/start`. A change applies to agent processes that start or restart after it.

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

## Related

- [Remove duplicate tests (coverage-based)](/docs/keploy-cloud/deduplication/): deduplicate after a replay with `keploy dedup`.
- [Recording filters](/docs/running-keploy/recording-filters/): exclude traffic before it is recorded.
- [Configuration file](/docs/running-keploy/configuration-file/): all `keploy.yml` keys.
