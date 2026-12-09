---
id: overview
title: Understand replay transforms
sidebar_label: Overview
description: Declarative replay transforms re-sign symmetric and asymmetric JWTs (including local jwks-swap), shift stale timestamps, replace environment values, and rewrite HTTP mock answers during keploy test, local keploy cloud replay, and keploy mock replay without editing recorded files or loosening assertions.
tags:
  - transforms
  - replay
  - jwt
  - universal mocker
keywords:
  - replay transforms
  - keploy transforms
  - jwt resign
  - keploy.yml transforms
  - self-hosted replay
---

# Understand replay transforms

**Replay Transforms** are declarative rules in `keploy.yml` that rewrite recorded HTTP test requests (`at: test.request`) and HTTP mock responses (`at: mock.answer`) in memory—re-signing symmetric or asymmetric JWTs (`jwt.resign`), shifting stale business dates (`time.shift`), and overriding environment values (`set`)—without mutating your recorded Test Cases or Mocks on disk.

Replay Transforms are available in the Keploy Enterprise CLI binary; open-source `keploy` does not include the `transforms` command.

When you record traffic in one environment or weeks earlier, replaying those recordings later often fails for legitimate authentication reasons:

- A recorded HS256, HS384, or HS512 bearer token expired (`exp` is in the past).
- The token's `iat` claim is later than the recorded request timestamp, so `--freezeTime` alone triggers `ImmatureSignatureError`.
- Your CI or staging environment rotated the symmetric signing secret (`JWT_SECRET`).

Replay Transforms resolve these authentication failures deterministically, leave your assertions untouched, and run in both default replay mode and `KEPLOY_PROVEN=1` mode because they represent explicit configuration rather than automatic learning.

## Understand the transform pipeline

Every transform follows a four-stage pipeline during replay (`keploy test`, local `keploy cloud replay`, and `at: mock.answer` under `keploy mock replay`):

```text
match -> extract -> steps -> write back
```

1. **Match (`at` + optional `match`):** Select which recorded HTTP Test Cases (`at: test.request`) or HTTP Mocks (`at: mock.answer`) the transform applies to using optional filters (`kind`, `method`, `host`, `path` glob, `testSet`, `test`).
2. **Extract (`extract`):** Read a target HTTP header (`header.<Name>`), JSON body field or array wildcard (`body.<path>`, `body.items[*].field`), URL query parameter (`url.query.<name>`), or URL path segment (`url.path[n]`).
3. **Steps (`steps`):** Run an optional `bearer` codec followed by `jwt.resign` (`mode: secret` for HS256/HS384/HS512 via `${secret:NAME}`/`${env:NAME}`/`${file:path}` with `keyEncoding: raw|base64|hex`, or `mode: jwks-swap` for local asymmetric RS*/ES*/EdDSA), `time.shift`, or `set`.
4. **Write back (and optional `propagate`):** Write the transformed value back into the outgoing test request or served mock response in memory. Under `KEPLOY_PROVEN=1`, when your application forwards a re-signed header to plaintext downstream HTTP Mocks, `propagate.targets` binds the recorded value to the live re-signed value in memory so those downstream Mocks match cleanly.

## Check current scope and roadmap

| Capability                                                                                                    | Status            | Details                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `at: test.request` and `at: mock.answer`                                                                      | **Available now** | Rewrite outgoing HTTP Test Case requests and in-memory HTTP Mock responses during `keploy test`, local `keploy cloud replay`, and `keploy mock replay` (`mock.answer`) |
| Places: `header.<Name>`, `body.<path>` (with `[0]` & `[*]`), `url.query.<name>`, `url.path[n]`                | **Available now** | Bracket JSON array indexing and `[*]` fan-out with automatic overlap refusal (`REFUSE_DUPLICATE_PLACE`)                                                                |
| `bearer` codec + `jwt.resign` (`mode: secret` HS256/384/512 & `mode: jwks-swap` RS*/ES*/EdDSA)                | **Available now** | Supports `${secret:NAME}`, `${env:NAME}`, `${file:path}`, `keyEncoding: raw\|base64\|hex`, local JWKS mock swapping, and `x5c`                                         |
| `time.shift` and `set`                                                                                        | **Available now** | Shift timestamps with `--freezeTime=false` (`REFUSE_FROZEN_TIME_SHIFT` guard) and set literals or `${secret:}`/`${env:}`/`${file:}`                                    |
| `propagate.targets` (`use: [header.<Name>]`) for plaintext HTTP Mocks                                         | **Available now** | Binds forwarded request headers under `KEPLOY_PROVEN=1` with redacted `sensitive: true` variables                                                                      |
| Offline preview & audit (`keploy transforms list\|test\|schema`)                                              | **Available now** | Validates rules, previews redacted before/after values, and prints the embedded Draft 2020-12 JSON Schema                                                              |
| Piped `extract` (`\|cookie`, `\|b64`, `\|pct`), `propagate.answer`/`ignore`, non-header `propagate.use`       | **Coming**        | Refused at load time (`REFUSE_INVALID_CONFIG`) in the current release                                                                                                  |
| Encrypted `propagate`, encrypted `jwks-swap`, and `keploy cloud replay --trigger` in-cluster transforms       | **Coming**        | Fail closed (`REFUSE_ENCRYPTED_PROPAGATE_UNSUPPORTED`, `REFUSE_KMS_UNAVAILABLE`, `REFUSE_INVALID_CONFIG`)                                                              |
| `mock.request` responder capture/echo, `k8s-proxy` cluster auto-replay, and console-managed transform storage | **Coming**        | Planned for upcoming releases                                                                                                                                          |

:::note Replay surfaces
Replay Transforms run during `keploy test`, local `keploy cloud replay`, and (for `at: mock.answer`) `keploy mock replay`. Remote in-cluster `keploy cloud replay --trigger` and `at: test.request` under `keploy mock replay` fail closed with `REFUSE_INVALID_CONFIG`.
:::

### Understand encrypted (`ENC:`) recordings and redaction

- Non-propagate transforms (`jwt.resign` in `mode: secret`, `time.shift`, `set`) over encrypted recordings (`record.enableEncryption: true`) run post-decryption during **local `keploy cloud replay`**. Under `keploy test` and `keploy mock replay`, `record.enableEncryption: true` fails closed with `REFUSE_INVALID_CONFIG` and `ENC:` values fail closed with `REFUSE_KMS_UNAVAILABLE`.
- Encrypted `propagate` (`REFUSE_ENCRYPTED_PROPAGATE_UNSUPPORTED`) and encrypted `mode: jwks-swap` (`REFUSE_KMS_UNAVAILABLE`) fail closed across all replay commands.
- During offline `keploy transforms test` dry-run previews, Keploy refuses `ENC:` targets cleanly with `REFUSE_KMS_UNAVAILABLE` instead of treating ciphertext as a malformed JWT or timestamp.
- Keploy redacts signing keys, values resolved from `${secret:}` / `${env:}` / `${file:}`, live re-signed tokens, and recorded bearer tokens from test reports (`TestResult.Req`, `TestResult.Variables`, and `applied_transforms`), `KEPLOY NEXT` blocks, and `--json` output, and does not log resolved secret bytes.

## Rely on hard safety rules

Replay Transforms enforce strict guardrails at load time and runtime so a transform can never mask a real regression:

- **Never rewrites expected values or status codes:** A transform only modifies outgoing test requests (`at: test.request`) or in-memory HTTP mock responses (`at: mock.answer`). Your application's recorded expected response status, headers, and body remain untouched.
- **Never loosens matching:** Transforms do not ignore fields or widen Mock matchers. Matching relaxation belongs strictly under noise configuration; noise and transforms never merge.
- **Single source of truth (`keploy.yml`):** Replay Transforms read strictly from `keploy.yml` in your repository. Duplicate transforms targeting overlapping `(at, match, extract)` places—or any transform colliding with a learned, minted, or template-captured variable place—are refused at load time.
- **Fail closed at runtime (`TEST_CASE_REFUSED`):** If a transform fails at runtime on a specific Test Case (for example, a malformed recorded JWT), Keploy fails that Test Case with category `TEST_CASE_REFUSED` **before sending the request**, so your application never receives a broken request.
- **Transparent reporting:** Every Test Case that runs with active transforms records `applied_transforms` and `clock_freeze` (with secrets, headers, and variables redacted) in `keploy/reports/test-run-N/<set>-report.yaml` and surfaces a caveat in `KEPLOY NEXT` output.
- **No silent persistence into Mocks:** Declared propagation bindings attach in memory with `source: declared` and are stripped before any Mock write-back, so `keploy.yml` rules never leak into recorded Mock files.

## Compare transforms with related Keploy features

Keploy separates five mechanisms that solve different replay problems:

| Mechanism                                   | Purpose                                                                                                                                                                                                                                                     | When to use                                                                                                                                                                           |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Replay Transforms (`transforms:`)**       | Deterministically rewrite HTTP test requests (`at: test.request`) and HTTP mock answers (`at: mock.answer`) via `jwt.resign` (`secret` or `jwks-swap`), `time.shift`, and `set` during `keploy test`, local `keploy cloud replay`, and `keploy mock replay` | Expired symmetric or OIDC/asymmetric JWTs, rotated signing keys, stale business dates, and staging-vs-prod header/body/URL overrides                                                  |
| **Noise (`noise`, `mock.noise`)**           | Ignore volatile response fields in assertions or volatile request fields during Mock matching                                                                                                                                                               | Request IDs, trace headers, server headers, or non-semantic formatting drift                                                                                                          |
| **Template captures (`keploy templatize`)** | Capture an ID or token emitted by one Test Case response (`{{capture string .k}}`) and inject it into a later Test Case request (`{{string .k}}`)                                                                                                           | Inter-test ID chaining where Test 2 consumes an ID created by Test 1 (see [Keploy Templatize](../running-keploy/keploy-templatize.md))                                                |
| **Learned minted IDs & rules**              | Track values your application mints or reads from its clock during `KEPLOY_PROVEN=1` replays                                                                                                                                                                | Runtime UUIDs and app-generated IDs (see [Values that change](../universal-mocker/guides/changing-values.md) and [Rules in keploy.yml](../universal-mocker/guides/declared-rules.md)) |
| **Time Freezing (`--freezeTime`)**          | Roll your application's process clock back to the recorded Test Case timestamp                                                                                                                                                                              | Apps validating recorded timestamps or unchanged-secret tokens (see [Time Freezing](../keploy-cloud/time-freezing.md))                                                                |

### Understand how `jwt.resign` interacts with `--freezeTime`

During `keploy test`, Keploy derives `clock_freeze` by combining the agent's time-freeze verification state, the agent's replay clock window reader, and the recorded request timestamp to resolve `now` for `jwt.resign`:

- When time freezing is enabled and agent verification passes, `clock_freeze.active` is `true`, `clock_freeze.instant` records the active frozen instant (the replay clock window floor when a window is active, or the recorded request timestamp truncated to the second otherwise), and `jwt.resign` evaluates `now` against that frozen instant.
- When time freezing is off (`--freezeTime=false` in default mode), when freeze verification does not succeed, or when running under `KEPLOY_PROVEN=1` on a Test Case that declares a `real:` list, `clock_freeze.active` is `false` and `jwt.resign` evaluates `now` against the wall clock.
- Under `KEPLOY_PROVEN=1`, `keploy test` enforces time freezing on by default even if `--freezeTime=false` is passed, so `clock_freeze.active` reports `true` (and `jwt.resign` signs against the frozen clock) whenever freeze verification succeeds and the Test Case has no `real:` list.

## Self-hosted and air-gapped

Replay Transforms execute locally inside the Keploy Enterprise CLI on your developer workstations and private CI runners:

- **Offline inspection and preview:** `keploy transforms list`, `keploy transforms test`, and `keploy transforms schema` embed the Draft 2020-12 JSON Schema directly in the binary and run locally without a Keploy API server. Set `DO_NOT_TRACK=1` (or `disableTele: true` in `keploy.yml`) and `KEPLOY_DISABLE_AUTO_UPDATE=1` to disable startup telemetry and update checks.
- **Telemetry and update opt-outs:** Set `disableTele: true` in `keploy.yml` (or export `DO_NOT_TRACK=1`) together with `KEPLOY_DISABLE_AUTO_UPDATE=1`.
- **Self-hosted `keploy test` endpoints:** Because `keploy test` verifies your API key and uploads test reports by default, authenticate against your self-hosted cluster with `--k8s-proxy-url` or `KEPLOY_K8S_PROXY_URL` (or `keploy login --k8s-proxy-url <url>`—sign-in checks the flag, environment variable, or saved login before `keploy.yml` is loaded; or use a self-hosted Keploy Enterprise binary built for your internal API server) and set `test.disableReportUpload: true` in `keploy.yml` when you want reports written strictly to local disk.
- **Customer secrets:** Reference signing keys and sensitive values with `${secret:NAME}`, `${env:NAME}`, or `${file:path}`. Secret values are never written to `keploy.yml`, reports, or logs.
- **Upgrades:** After upgrading the Keploy Enterprise CLI binary, validate existing `keploy.yml` transform blocks offline with `keploy transforms list` before running CI.

## Next steps

- [Re-sign expired JWTs during replay](./how-to-resign-jwt.md): Follow a complete walkthrough covering symmetric HS\* secrets, local asymmetric `jwks-swap`, `KEPLOY_PROVEN=1` propagation, and `--freezeTime`.
- [Shift dates, replace values, and rewrite mock answers](./how-to-shift-dates-and-values.md): Use `time.shift`, `set`, `at: mock.answer`, and JSON body / URL places.
- [Preview and audit transforms](./preview-and-audit.md): Dry-run transforms offline with `keploy transforms list`, `keploy transforms test`, and `keploy transforms schema`, and inspect redacted reports.
- [Drive transforms and virtual services with coding agents](./coding-agents.md): Let Claude Code, Cursor, or another coding agent act on `KEPLOY NEXT` blocks.
- [Transforms reference](./reference.md): Inspect the full `transforms:` schema, `jwt.resign` options, refusal codes, and CLI flags.
