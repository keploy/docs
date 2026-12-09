---
id: reference
title: Transforms reference
sidebar_label: Reference
description: Complete reference for keploy.yml transforms configuration, place grammar, bearer codec, jwt.resign (secret and jwks-swap), time.shift, set, propagate.targets, CLI commands and flags, REFUSE_* codes, KEPLOY NEXT phases, and exit codes.
tags:
  - transforms
  - reference
  - schema
  - cli
keywords:
  - transforms.schema.json
  - keploy transforms list
  - keploy transforms test
  - keploy transforms schema
  - keyEncoding
  - REFUSE_LITERAL_KEY
  - REFUSE_ALG_UNSUPPORTED
  - REFUSE_INVALID_CONFIG
  - REFUSE_ENCRYPTED_PROPAGATE_UNSUPPORTED
  - transforms phases
---

# Transforms reference

This page documents the `transforms:` configuration schema in `keploy.yml`, supported place syntax, steps (`bearer`, `jwt.resign`, `time.shift`, `set`), CLI commands, load-time and runtime refusal codes, `KEPLOY NEXT` phases, and exit codes. Replay Transforms are available in the Keploy Enterprise CLI binary and execute during `keploy test`, local `keploy cloud replay`, and (for `at: mock.answer`) `keploy mock replay`.

To print the exact Draft 2020-12 JSON Schema embedded in your installed Keploy binary offline, run:

```bash
keploy transforms schema
```

## Configure `transforms:` in `keploy.yml`

`transforms:` is a top-level list in `keploy.yml`. Each entry defines one rule that matches recorded HTTP test requests (`at: test.request`) or HTTP mock responses (`at: mock.answer`), extracts a target value, runs an ordered list of steps, and writes the transformed value back in memory.

```yaml
transforms:
  - name: fresh-jwt # Required: unique identifier (^[A-Za-z0-9][A-Za-z0-9._-]*$)
    at: test.request # Required: test.request | mock.answer
    match: # Optional: omit to match all HTTP test requests / mocks
      kind: Http # Optional: Http | HTTP | http
      method: GET # Optional: HTTP method (omit to match all)
      host: api.local # Optional: normalized with/without :port
      path: /api/v1/** # Optional: exact path or glob (*, **)
      testSet: manual # Optional: restrict to a specific Test Set
      test: test-1 # Optional: restrict to a specific Test Case
    extract: header.Authorization # Required: header.<Name>, body.<path>, url.query.<name>, url.path[n]
    steps: # Required: optional "bearer" codec + jwt.resign | time.shift | set
      - bearer
      - jwt.resign:
          mode: secret # secret (default) | jwks-swap
          key: ${secret:JWT_SECRET}
          keyEncoding: raw # raw | base64 | hex
          alg: recorded
          expOffset: 1h
          preserveClaims: true
          expCap: 24h
          claims:
            iat: now
            exp: now+1h
    propagate: # Optional: bind rewritten header to plaintext HTTP mocks (KEPLOY_PROVEN=1)
      targets:
        - match:
            kind: Http
            host: downstream.local
          use:
            - header.Authorization
```

### Top-level transform fields

| Field               | Type     | Required         | Description                                                                                                                                                                                                                                                                                                             |
| ------------------- | -------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`              | `string` | Yes              | Unique transform identifier matching `^[A-Za-z0-9][A-Za-z0-9._-]*$` (letters, digits, dots, dashes, underscores).                                                                                                                                                                                                       |
| `at`                | `string` | Yes              | Hook point: `test.request` or `mock.answer`. (`mock.request` capture/echo is coming.)                                                                                                                                                                                                                                   |
| `match`             | `object` | No               | Optional filter selecting which HTTP Test Cases or Mocks this rule applies to.                                                                                                                                                                                                                                          |
| `match.kind`        | `string` | No               | Protocol kind (`Http`, `HTTP`, `http`, or empty).                                                                                                                                                                                                                                                                       |
| `match.method`      | `string` | No               | HTTP method filter (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, etc.).                                                                                                                                                                                                                                                     |
| `match.host`        | `string` | No               | Target host filter (normalized with or without `:port`, e.g., `downstream.local` matches `downstream.local:8081`).                                                                                                                                                                                                      |
| `match.path`        | `string` | No               | URL path filter supporting single-segment `*` and multi-segment `**` globs.                                                                                                                                                                                                                                             |
| `match.testSet`     | `string` | No               | Restrict the rule to a specific recorded Test Set name.                                                                                                                                                                                                                                                                 |
| `match.test`        | `string` | No               | Restrict the rule to a specific Test Case name (for example, `test-1`).                                                                                                                                                                                                                                                 |
| `extract`           | `string` | Yes              | Target HTTP place: `header.<Name>`, `body.<json path>` (including `[0]` and `[*]`), `url.query.<name>`, or `url.path[n]`.                                                                                                                                                                                               |
| `steps`             | `array`  | Yes              | Non-empty ordered list containing optional `"bearer"` codec and an action step (`jwt.resign`, `time.shift`, or `set`).                                                                                                                                                                                                  |
| `propagate`         | `object` | No               | Optional propagation specification binding the rewritten `test.request` value to plaintext HTTP Mocks under `KEPLOY_PROVEN=1` (required under `KEPLOY_PROVEN=1` when recorded downstream mocks carry the rewritten header). Refused with `REFUSE_ENCRYPTED_PROPAGATE_UNSUPPORTED` when `record.enableEncryption: true`. |
| `propagate.targets` | `array`  | With `propagate` | Non-empty list of `{ match, use }` rules where `use` lists plain HTTP request headers (`^header\.[A-Za-z0-9-]+$`, such as whole `header.Authorization`). `answer`, `ignore`, and non-header `use` places are coming and refused at load time (`REFUSE_INVALID_CONFIG`).                                                 |

## Place grammar

- **`extract`:** Supports `header.<Name>` (case-insensitive HTTP header), `body.<path>` (JSON object fields, concrete array index `body.items[0].id`, and wildcard fan-out `body.items[*].expiresAt`), `url.query.<name>` (`at: test.request`), and `url.path[n]` (`at: test.request`). Piped `extract` expressions (such as `header.Cookie|cookie.session`) are coming and refused at load time (`REFUSE_INVALID_CONFIG`).
- **Array indexing:** Keploy's place parser indexes JSON arrays using bracket notation (`body.items[0].productId` or `body.items[*].productId`), not dot-numeric segments (`body.items.0.productId`). Wildcard and concrete places that overlap on the same `(at, match)` are refused with `REFUSE_DUPLICATE_PLACE`.
- **`propagate.targets[].use`:** Supports plain HTTP request headers (`^header\.[A-Za-z0-9-]+$`, such as whole `header.Authorization`). Non-header `use` places, `propagate.targets[].answer`, and `propagate.targets[].ignore` are coming and refused at load time with `REFUSE_INVALID_CONFIG`.

## Steps (`bearer`, `jwt.resign`, `time.shift`, `set`)

### `bearer` codec

```yaml
- bearer
```

Strips the `"Bearer "` prefix on extract and restores `"Bearer "` on write-back. Omit `- bearer` if the target header contains a raw JWT without a `"Bearer "` prefix.

### `jwt.resign` operation

Supports two signing modes:

1. **`mode: secret` (default):** Symmetric HMAC (`HS256`, `HS384`, `HS512`) signing using `${secret:NAME}`, `${env:NAME}`, or `${file:path}` with `keyEncoding: raw | base64 | hex`.
2. **`mode: jwks-swap`:** Local asymmetric (`RS256`, `RS384`, `RS512`, `ES256`, `ES384`, `ES512`, `EdDSA`) re-signing using an ephemeral per-run keypair and in-memory JWKS mock substitution (`jwksMatch`, optional `x5c: true|false`). Zero IdP private keys or external egress required.

```yaml
- jwt.resign:
    mode: secret # Optional: secret (default) | jwks-swap
    key: ${secret:JWT_SECRET} # Required in secret mode (${secret:NAME}, ${env:NAME}, or ${file:path}; disallowed in jwks-swap)
    keyEncoding: raw # Optional in secret mode: raw (default) | base64 | hex
    alg: recorded # Optional: recorded | HS256/384/512 (secret) | RS*/ES*/EdDSA (jwks-swap)
    expOffset: 1h # Optional: Go duration added to replay now for exp when claims.exp is omitted
    preserveClaims: true # Optional: default true; preserves recorded JWT claims not explicitly overridden
    expCap: 24h # Optional: maximum allowed exp delta above now (Go duration, default 24h)
    claims: # Optional: claim overrides ("now", "now+<dur>", "now-<dur>", or literals)
      iat: now
      exp: now+1h
      nbf: now
```

| Field            | Type      | Default      | Description                                                                                                                                                                                                                      |
| ---------------- | --------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mode`           | `string`  | `secret`     | Signing mode: `secret` (symmetric HMAC) or `jwks-swap` (local ephemeral asymmetric keypair + JWKS mock public-key swap).                                                                                                         |
| `key`            | `string`  | _(secret)_   | Secret reference (`${secret:NAME}`, `${env:NAME}`, or `${file:path}`) for `mode: secret`. Literal keys are refused with `REFUSE_LITERAL_KEY`. Must be omitted in `mode: jwks-swap`.                                              |
| `keyEncoding`    | `string`  | `raw`        | Encoding of symmetric key material in `mode: secret`: `raw`, `base64`, or `hex`. Must be omitted in `mode: jwks-swap`.                                                                                                           |
| `jwksMatch`      | `object`  | _(jwks)_     | Required in `mode: jwks-swap`: `TrafficFilter` selecting the recorded JWKS HTTP mock whose matching `kid` public JWK is swapped in memory. Must be omitted in `mode: secret`.                                                    |
| `x5c`            | `boolean` | `false`      | Optional in `mode: jwks-swap`: when `false` (default), strips stale `x5c`/`x5t`/`x5t#S256` fields; when `true`, emits a freeze-valid self-signed X.509 certificate in `x5c`/`x5t`/`x5t#S256`. Must be omitted in `mode: secret`. |
| `alg`            | `string`  | `recorded`   | Signing algorithm: `recorded`, `HS256`/`HS384`/`HS512` (`mode: secret`), or `RS256`/`RS384`/`RS512`/`ES256`/`ES384`/`ES512`/`EdDSA` (`mode: jwks-swap`). `none` is refused with `REFUSE_ALG_NONE`.                               |
| `expOffset`      | `string`  | _(none)_     | Go duration (such as `"1h"`) added to replay `now` for `exp` when `claims.exp` is not set (capped by `expCap`).                                                                                                                  |
| `preserveClaims` | `boolean` | `true`       | When `true`, preserves all recorded JWT claims not explicitly overridden in `claims`.                                                                                                                                            |
| `claims`         | `object`  | _(optional)_ | Claim overrides supporting `"now"`, `"now+<dur>"`, `"now-<dur>"`, or literal JSON values.                                                                                                                                        |
| `expCap`         | `string`  | `24h`        | Maximum allowed `exp` delta above `now` (Go duration). Requests exceeding `expCap` are refused with `REFUSE_EXP_CAP`.                                                                                                            |

### `time.shift` operation

Shifts a recorded timestamp forward by `(replayClock - recordingStart)` plus an optional fixed `offset`. Refused with `REFUSE_FROZEN_TIME_SHIFT` when `--freezeTime=true` (including under `KEPLOY_PROVEN=1`).

```yaml
- time.shift:
    format: auto # Optional: auto (default) | rfc3339 | rfc3339nano | http-date | date | unix | unix-ms | <Go layout>
    offset: 1h # Optional: fixed Go duration added on top of (replayClock - recordingStart)
```

### `set` operation

Replaces the extracted value with a constant literal or secret/environment/file reference (`${secret:NAME}`, `${env:NAME}`, `${file:path}`). Values loaded from `${secret:}`, `${env:}`, or `${file:}` are automatically marked sensitive and scrubbed by `RedactingReportDB`.

```yaml
- set: "staging-acme" # Shorthand scalar form (string, number, boolean, or null)
# Or explicit mapping form:
- set:
    value: ${env:TARGET_ENV}
```

## CLI commands and flags

### `keploy transforms list`

Validate `keploy.yml` transforms and report the current flow phase.

```bash
keploy transforms list [--path <dir>] [--json]
```

| Flag           | Description                                                                          |
| -------------- | ------------------------------------------------------------------------------------ |
| `--path <dir>` | Optional. Path to the directory containing `keploy.yml` and `keploy/` (default `.`). |
| `--json`       | Emit the top-level `NextBlock` JSON object (`transforms` payload in `snake_case`).   |

### `keploy transforms test`

Preview every configured transform offline against a recorded Test Set without starting your application.

```bash
keploy transforms test --set <set> [--path <dir>] [--test <testcase>] [--name <transform>] [--freezeTime] [--json]
```

| Flag                 | Description                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--set <set>`        | Required. Name of the recorded Test Set (for example, `manual` or `test-set-0`).                                                                       |
| `--path <dir>`       | Optional. Path to the directory containing `keploy.yml` and `keploy/` (default `.`).                                                                   |
| `--test <testcase>`  | Optional. Preview only the named Test Case (for example, `test-1`).                                                                                    |
| `--name <transform>` | Optional. Preview only the named transform from `keploy.yml`.                                                                                          |
| `--freezeTime`       | Optional. Evaluate transforms as if `--freezeTime` is enabled (when omitted, reads `test.freezeTime` from `keploy.yml` or falls back to the last run). |
| `--json`             | Emit the top-level `NextBlock` JSON object with `transforms.previews[]`.                                                                               |

### `keploy transforms schema`

Print the embedded Draft 2020-12 JSON Schema (`transforms.schema.json`) offline.

```bash
keploy transforms schema [--json]
```

## Report audit fields (`applied_transforms` and `clock_freeze`)

During `keploy test`, each Test Case result written by `RedactingReportDB` includes redacted `applied_transforms[]`, `clock_freeze`, and redacted `req` / `variables`:

| Field                               | Description                                                                                                                                                                                                                            |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `applied_transforms[].name`         | Transform name from `keploy.yml`.                                                                                                                                                                                                      |
| `applied_transforms[].at`           | Hook point (`test.request` or `mock.answer`).                                                                                                                                                                                          |
| `applied_transforms[].place`        | Target place expression (for example, `header.Authorization`, `body.quoteDate`).                                                                                                                                                       |
| `applied_transforms[].function`     | Operation applied (`jwt.resign`, `time.shift`, or `set`).                                                                                                                                                                              |
| `applied_transforms[].signing_mode` | Signing mode (`secret` or `jwks-swap` for `jwt.resign`).                                                                                                                                                                               |
| `applied_transforms[].secret_ref`   | Secret reference name (for example, `${secret:JWT_SECRET}`), never the secret value.                                                                                                                                                   |
| `applied_transforms[].summary`      | Redacted before/after summary.                                                                                                                                                                                                         |
| `clock_freeze.active`               | Boolean derived from the agent's time-freeze verification state and replay clock window reader (under `KEPLOY_PROVEN=1`, forced on by default and `true` whenever freeze verification succeeds and the Test Case has no `real:` list). |
| `clock_freeze.instant`              | Active frozen timestamp when `clock_freeze.active` is `true` (truncated to the second when unwindowed).                                                                                                                                |
| `variables[].sensitive`             | `true` for propagated sensitive bindings, with `value: "[REDACTED]"`, `recorded: "[REDACTED]"`, and `wordRun` / `wordRunRecorded` cleared.                                                                                             |

## Refusal codes (`REFUSE_*` and `TEST_CASE_REFUSED`)

Every load-time refusal exits with code `1` (`KEPLOY_RUN_RESULT.reason: "refused"`), sets `phase: transforms_invalid`, prefixes the message with `REFUSE_<CODE>:`, and includes structured `transforms.errors[].code` in `--json`:

| Code                                     | Cause                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Fix                                                                                                                                                         |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REFUSE_INVALID_CONFIG`                  | Schema error, unsupported `at`/step, piped `extract`, invalid `keyEncoding`, `propagate.answer`/`ignore`/non-header `use`, `record.enableEncryption: true` under `keploy test` / `keploy mock replay`, `cloud replay --trigger` with local transforms, or `mock replay` with `at: test.request`.                                                                                                                                                                                                                 | Validate `keploy.yml` against `keploy transforms schema` and match the supported replay surface.                                                            |
| `REFUSE_EMPTY_EXTRACT`                   | A transform or `propagate` target matched zero places containing a value across all matched requests/Mocks.                                                                                                                                                                                                                                                                                                                                                                                                      | Check `match` filters and `extract` / `use` place paths.                                                                                                    |
| `REFUSE_DUPLICATE_PLACE`                 | Two transforms share a name or target overlapping `(at, match, extract)` places (including wildcard `[*]` overlapping concrete `[0]`).                                                                                                                                                                                                                                                                                                                                                                           | Merge rules or narrow the `match` filters.                                                                                                                  |
| `REFUSE_VARIABLE_COLLISION`              | A transform targets a place already owned by a learned, minted, or template-captured variable.                                                                                                                                                                                                                                                                                                                                                                                                                   | Remove the conflicting transform or adjust its target place.                                                                                                |
| `REFUSE_LITERAL_KEY`                     | `jwt.resign.key` received a hardcoded key instead of `${secret:NAME}`, `${env:NAME}`, or `${file:path}`.                                                                                                                                                                                                                                                                                                                                                                                                         | Move the secret to an env var or mounted file reference.                                                                                                    |
| `REFUSE_ALG_NONE`                        | `jwt.resign` attempted to sign with `alg: none`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Use `alg: recorded` or an explicit supported algorithm.                                                                                                     |
| `REFUSE_ALG_UNSUPPORTED`                 | `jwt.resign` encountered an algorithm unsupported by its `mode` (for example, `PS256`, or asymmetric `RS256` under `mode: secret`).                                                                                                                                                                                                                                                                                                                                                                              | Use `HS256`/`HS384`/`HS512` (`mode: secret`) or `RS*`/`ES*`/`EdDSA` (`mode: jwks-swap`).                                                                    |
| `REFUSE_EXP_CAP`                         | `jwt.resign` requested an `exp` lifetime or `expOffset` exceeding `expCap` (default `24h`).                                                                                                                                                                                                                                                                                                                                                                                                                      | Reduce `claims.exp` / `expOffset` or raise `expCap`.                                                                                                        |
| `REFUSE_UNKNOWN_PLACE_STEP`              | A write-back place used an unsupported decode pipe (`\|cookie`, `\|b64`, `\|pct`, `\|jwt.<claim>`).                                                                                                                                                                                                                                                                                                                                                                                                              | Target a supported header, JSON body, or URL place directly.                                                                                                |
| `REFUSE_LOW_ENTROPY_PROPAGATE`           | A propagated value failed minimum entropy checks (must have length `>= 8`, Shannon entropy `>= 2.5` bits/char, and `>= 24` bits total).                                                                                                                                                                                                                                                                                                                                                                          | Propagate only high-entropy tokens or identifiers.                                                                                                          |
| `REFUSE_PROPAGATE_REQUIRES_PROVEN`       | Either (1) `propagate` targeted a header outside the switch-off ignored set (the five credential headers `Authorization`, `Proxy-Authorization`, `Cookie`, `X-Api-Key`, `X-Auth-Token` plus Keploy's built-in flaky/transport headers `models.FlakyHeaders` such as `X-Request-Id`, `traceparent`, `Date`, `Idempotency-Key`, and `X-Csrf-Token`) while `KEPLOY_PROVEN` is off, or (2) under `KEPLOY_PROVEN=1`, the rewritten header also appears on recorded downstream HTTP Mocks without a `propagate` block. | Add `propagate.targets` targeting the downstream mock under `KEPLOY_PROVEN=1`, or remove `propagate` if unused.                                             |
| `REFUSE_ENCRYPTED_PROPAGATE_UNSUPPORTED` | `propagate` was configured while `record.enableEncryption: true`.                                                                                                                                                                                                                                                                                                                                                                                                                                                | Encrypted propagation is coming; use plaintext recordings when propagating headers.                                                                         |
| `REFUSE_SECRET_UNRESOLVED`               | A `${secret:NAME}`, `${env:NAME}`, or `${file:path}` reference could not be resolved at replay time (missing env var, or missing/unreadable/empty file).                                                                                                                                                                                                                                                                                                                                                         | Export the env var or verify the file path and contents before running replay.                                                                              |
| `REFUSE_KMS_UNAVAILABLE`                 | An encrypted `ENC:` field was targeted during offline `keploy transforms test`, during `keploy test` / `keploy mock replay` (runtime decryption is only available in local `keploy cloud replay`), or by `mode: jwks-swap` (which requires inspecting recorded `alg`/`kid` at preload).                                                                                                                                                                                                                          | Run non-propagate encrypted transforms under local `keploy cloud replay`, or use plaintext recordings for `keploy test`, `jwks-swap`, and offline dry-runs. |
| `REFUSE_FROZEN_TIME_SHIFT`               | `time.shift` was configured while `--freezeTime=true` (or under `KEPLOY_PROVEN=1`, which forces time freeze on).                                                                                                                                                                                                                                                                                                                                                                                                 | Run with `--freezeTime=false` when shifting timestamps forward.                                                                                             |
| `REFUSE_JWKS_NO_MATCH`                   | `mode: jwks-swap` matched zero recorded JWKS mocks in `jwksMatch`, could not find the recorded `kid`, or encountered an ambiguous kid-less JWKS.                                                                                                                                                                                                                                                                                                                                                                 | Ensure the recorded JWKS mock matches `jwksMatch` and carries the expected `kid`.                                                                           |

### Runtime and preview refusals

The following refusal codes occur per Test Case during `keploy transforms test` dry-run preview or at replay time during `keploy test` / `keploy cloud replay` (not at static config load time):

| Code                                     | Cause                                                                                | Behavior                                                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `REFUSE_MALFORMED_JWT`                   | Extracted header value is not a valid compact JWS (`header.payload.signature`).      | Reported during `keploy transforms test` preview; during replay, triggers a runtime `TEST_CASE_REFUSED` failure so the request is unsent. |
| `REFUSE_MALFORMED_TIME`                  | Extracted value could not be parsed according to the configured `time.shift` format. | Reported during `keploy transforms test` preview; during replay, triggers a runtime `TEST_CASE_REFUSED` failure so the request is unsent. |
| `TEST_CASE_REFUSED` _(failure category)_ | A transform refused a single Test Case at runtime (such as `REFUSE_MALFORMED_JWT`).  | Recorded in `failure_info.category`; Keploy fails that Test Case unsent while valid sibling Test Cases still run.                         |

## `transforms` NEXT phases

`phase` is computed statically from repository config, recordings, and the latest test report on every command:

| Phase                   | Meaning                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| `transforms_none`       | No `transforms:` entries are configured in `keploy.yml`.                                  |
| `transforms_invalid`    | One or more transforms failed schema or guardrail validation (`REFUSE_*`).                |
| `transforms_configured` | Transforms are valid and configured (or previewed), but have not yet passed a replay run. |
| `transforms_verified`   | The latest replay report applied these transforms and passed.                             |

## Exit codes

| Exit code | `KEPLOY_RUN_RESULT.reason`                  | Meaning                                                                                                       |
| --------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `0`       | _(none)_                                    | Clean `list`, `test`, or `schema`.                                                                            |
| `1`       | `refused` / `tests_failed` / `keploy_error` | Config/guardrail refusal (`REFUSE_*`), failed replay tests (including `TEST_CASE_REFUSED`), or runtime error. |
| `5`       | `auth_required`                             | Missing or expired Keploy authentication session during `keploy test`.                                        |
| `8`       | _(none)_                                    | CLI usage error (unknown command, invalid flag, or wrong argument count).                                     |

## Self-hosted and air-gapped

- **Offline commands:** `keploy transforms list`, `keploy transforms test`, and `keploy transforms schema` run locally without a Keploy API server. Set `DO_NOT_TRACK=1` (or `disableTele: true` in `keploy.yml`) and `KEPLOY_DISABLE_AUTO_UPDATE=1` to disable startup telemetry and update checks.
- **Telemetry and self-hosted `keploy test`:** Set `disableTele: true` in `keploy.yml` (or export `DO_NOT_TRACK=1`) together with `KEPLOY_DISABLE_AUTO_UPDATE=1`. For self-hosted `keploy test` runs, authenticate against your cluster with `--k8s-proxy-url` or `KEPLOY_K8S_PROXY_URL` (or `keploy login --k8s-proxy-url <url>`—sign-in checks the flag, environment variable, or saved login before `keploy.yml` is loaded; or use a self-hosted Keploy Enterprise binary built for your internal API server) and set `test.disableReportUpload: true` in `keploy.yml` when keeping reports strictly local.
- **Embedded schema:** `transforms.schema.json` is compiled directly into the Keploy Enterprise binary.
- **Upgrades:** After upgrading the Keploy Enterprise CLI binary, re-export `keploy transforms schema` for IDE validation and run `keploy transforms list` to verify existing configs.

## Related

- [Understand replay transforms](./overview.md)
- [Re-sign expired JWTs during replay](./how-to-resign-jwt.md)
- [Shift dates, replace values, and rewrite mock answers](./how-to-shift-dates-and-values.md)
- [Preview and audit transforms](./preview-and-audit.md)
- [Virtual service specification reference](../virtual-services/reference.md)
