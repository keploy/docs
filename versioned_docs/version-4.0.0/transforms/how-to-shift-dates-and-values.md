---
id: how-to-shift-dates-and-values
title: Shift dates, replace values, and rewrite mock answers
sidebar_label: Shift dates and values
description: "Use time.shift, set, at: mock.answer, JSON body/URL places, and ${secret:}/${env:}/${file:} references to keep recorded dates, IDs, and mock responses valid during replay."
tags:
  - transforms
  - time.shift
  - set
  - mock.answer
  - replay
keywords:
  - time.shift
  - set transform
  - mock.answer
  - body path wildcard
  - url.query
  - url.path
  - REFUSE_FROZEN_TIME_SHIFT
---

# Shift dates, replace values, and rewrite mock answers

Beyond JWT re-signing, recorded traffic often fails replay because of stale business dates (`quoteDate`, `expiresAt`), environment-specific IDs or API keys (`body.tenantId`, `url.query.region`, `header.X-Api-Key`), or downstream HTTP mock responses that carry expired timestamps or staging-specific fields.

This guide shows how to combine `time.shift`, `set`, `at: mock.answer`, JSON body and URL places, and `${secret:}` / `${env:}` / `${file:}` references in `keploy.yml`. Replay Transforms are available in the Keploy Enterprise CLI binary and apply to `keploy test`, local `keploy cloud replay`, and (for `at: mock.answer`) `keploy mock replay`.

## Supported places

Every transform declares an `extract:` place:

| Place syntax             | Hook points                   | Description                                                                          |
| ------------------------ | ----------------------------- | ------------------------------------------------------------------------------------ |
| `header.<Name>`          | `test.request`, `mock.answer` | Case-insensitive HTTP header lookup and write-back                                   |
| `body.<dot.path>`        | `test.request`, `mock.answer` | JSON object field or array index (e.g. `body.quote.date`, `body.items[0].expiresAt`) |
| `body.<path>[*].<field>` | `test.request`, `mock.answer` | Wildcard fan-out rewriting every matching array element                              |
| `url.query.<name>`       | `test.request`                | Query parameter value (preserves other query params)                                 |
| `url.path[<index>]`      | `test.request`                | Zero-based URL path segment                                                          |

## Shift dates with `time.shift`

`time.shift` advances a recorded timestamp by the exact delta between the recorded request/mock baseline timestamp and the replay clock (`replayClock - recordingStart`), preserving its wire format.

Supported `format` values: `auto` (default), `rfc3339`, `rfc3339nano`, `http-date`, `date` (`YYYY-MM-DD`), `unix`, `unix-ms`, or an explicit Go time layout (such as `2006/01/02`). You can also add an optional fixed `offset` (for example, `offset: "1h"` or `offset: "-15m"`) on top of `(replayClock - recordingStart)`.

```yaml
transforms:
  - name: shift-quote-date
    at: test.request
    match:
      kind: Http
      path: /api/v1/quotes/**
    extract: body.quoteDate
    steps:
      - time.shift:
          format: auto

  - name: shift-mock-expiry
    at: mock.answer
    match:
      kind: Http
      host: pricing.internal
      path: /v1/rate
    extract: body.expiresAt
    steps:
      - time.shift:
          format: rfc3339
```

### Freeze-time safety (`REFUSE_FROZEN_TIME_SHIFT`)

When `--freezeTime=true` (or under `KEPLOY_PROVEN=1`, which forces time freezing), shifting dates forward while the application clock is frozen to the recording timestamp would cause clock skew between the request and the app. Keploy fails closed with `REFUSE_FROZEN_TIME_SHIFT` instead of silently applying a conflicting shift:

- Run with `--freezeTime=false` when using `time.shift` under wall-clock replay.
- Preview offline with `keploy transforms test --freezeTime=false --set <test-set>`.

## Replace values with `set` and `${secret:}` / `${env:}` / `${file:}`

Use `set` to replace a header, JSON body field, or URL query/path segment with either a literal value or a secret/environment/file reference:

```yaml
transforms:
  - name: set-staging-customer
    at: test.request
    match:
      kind: Http
      path: /api/v1/quotes/**
    extract: body.customer
    steps:
      - set: "staging-acme"

  - name: set-query-env
    at: test.request
    match:
      kind: Http
      path: /api/v1/quotes/**
    extract: url.query.env
    steps:
      - set: ${env:TARGET_ENV}

  - name: set-api-key-from-file
    at: test.request
    match:
      kind: Http
      path: /api/v1/quotes/**
    extract: header.X-Api-Key
    steps:
      - set: ${file:./secrets/api-key.txt}

  - name: override-mock-tier
    at: mock.answer
    match:
      kind: Http
      host: pricing.internal
      path: /v1/rate
    extract: body.tier
    steps:
      - set: "enterprise-vip"
```

### Redaction and secrecy guarantees

- Values resolved from `${secret:NAME}`, `${env:NAME}`, or `${file:path}` are automatically marked sensitive and registered with Keploy's report redactor (including URL-encoded and JSON-escaped variants), so `RedactingReportDB` scrubs them to `[REDACTED]` in test reports, variables, diffs, and `applied_transforms` summaries, and transform execution never logs resolved secret bytes.
- Relative `${file:path}` references resolve against the directory containing `keploy.yml`, while absolute paths (such as mounted Kubernetes secret files under `/var/run/secrets/...`) are accepted directly; missing, unreadable, or empty files fail closed with `REFUSE_SECRET_UNRESOLVED`.
- `at: mock.answer` rewrites recorded HTTP mocks strictly in memory; `mocks.yaml` on disk is never modified.
- Transforms never modify expected test responses or status codes.

## Preview offline before running tests

Always preview your transforms against recorded fixtures before running live replay:

```bash
keploy transforms test --freezeTime=false --set manual --json
```

`keploy transforms test` validates every `extract:` place, codec, step, secret reference, and freeze-time constraint offline without starting your application.

## Self-hosted and air-gapped

- **Zero external calls:** `time.shift`, `set`, `at: mock.answer`, and `keploy transforms test` execute 100% locally inside the Enterprise CLI with zero calls to `keploy.io` or external services.
- **Kubernetes Secret volume mounts:** Use `${file:/var/run/secrets/...}` or `${secret:ENV_NAME}` (backed by a Kubernetes `secretKeyRef`) so secret material stays inside your cluster and is never committed to `keploy.yml`.
- **On-disk immutability:** Recorded `tests/*.yaml` and `mocks.yaml` files are never rewritten during replay; every transform runs in memory and every sensitive value is redacted from uploaded or local reports.
