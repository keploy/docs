---
id: telemetry
title: Telemetry Transparency
sidebar_label: Telemetry transparency
description: Exactly what Keploy sends for pseudonymous usage telemetry, what it never sends, and how to turn it off.
tags:
  - telemetry
  - privacy
  - analytics
keywords:
  - telemetry
  - pseudonymous usage data
  - opt out
  - DO_NOT_TRACK
  - disableTele
---

# Telemetry transparency

Keploy sends pseudonymous usage telemetry: counts and outcomes, never
your traffic. This page lists every field the client sends, the events it
fires, and the switches that turn it off. If a field is not listed
here, Keploy does not send it.

This page was checked against keploy/keploy `main` at `33aaa9a22`.

## Where it goes

Events are sent as JSON over HTTPS to
`https://telemetry.keploy.io/analytics` by default. Set
`KEPLOY_TELEMETRY_URL` to send them to a receiver you control instead
(for local development, point it at a local endpoint such as
`http://localhost:3030/analytics`). Sends are asynchronous, carry a
two-second client timeout, and never block or fail your run: a dropped
event is silently discarded.

## What every event contains

Every event shares the same envelope:

| Field                                                   | Source                                                                                                                                                                                                                       |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Event type and creation/sent timestamps                 | The event itself                                                                                                                                                                                                             |
| Installation ID (optional)                              | A stable per-machine pseudonymous ID (see below); absent when no OS machine ID is available, so receivers must not require it                                                                                                |
| Operating system and architecture                       | The host Keploy runs on                                                                                                                                                                                                      |
| Keploy version and edition (`oss` or your distribution) | The running binary                                                                                                                                                                                                           |
| CI detection                                            | Whether a known CI environment was detected, and which provider; an explicit `KEPLOY_INVOKER=ci` also counts                                                                                                                 |
| Git repository slug                                     | `owner/repo` from the `origin` remote or CI variables — **only** when the host is a public one (github.com, gitlab.com, bitbucket.org, codeberg.org, gitea.com). Private hosts, IP addresses, and local paths are never sent |
| Event metadata                                          | The per-event counts below                                                                                                                                                                                                   |

Two envelope-adjacent facts are worth stating plainly:

- **No hostname, username, or IP address is put in the payload.** As
  with any HTTPS request, the receiving server can see the connection
  source address at the transport layer; the client does not send it
  as data.
- One exception: on Woodpecker or Drone CI, the CI system hostname
  is included when it is a `keploy.com` host (taken from
  `CI_SYSTEM_HOST`/`CI_SYSTEM_URL`); other CI systems never include
  a system hostname.

### The installation ID

The installation ID is an HMAC-SHA256 hash of your operating system's
machine ID, keyed with a constant Keploy application string. The raw
machine ID never leaves the host and nothing is written to disk for
this purpose; the hash is deterministic, so every run on the same
machine reports the same ID. Be aware of the limit of that guarantee:
anyone who already holds your raw machine ID (for example from a
Keploy version before v3.7.11, which sent it unhashed) can compute
the hash and join the two.
When telemetry is disabled, or no OS machine ID is available, no ID
is sent at all.

## The events

| Event                                          | When                                                                | Fields beyond the envelope                                                                                                                                                                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Ping`                                         | At most once per hour per process (deduplicated machine-wide)       | None                                                                                                                                                                                                                                                      |
| `TestRun`                                      | A `keploy test` run finishes                                        | Passed/failed test counts, test-set count, mocks consumed, run status (`pass`/`fail`), and `host-domains`: the distinct destination hostnames from the run's test cases (request URL/`Host` header/`:authority`, hostname only — no port, path, or query) |
| `TestSetRun`                                   | A single test set finishes                                          | Passed/failed counts, test-set name, run status                                                                                                                                                                                                           |
| `TestRunAborted`                               | A test run stops before its summary (setup/instrumentation failure) | Status and a categorized stop reason                                                                                                                                                                                                                      |
| `MockTestRun`                                  | Mock replay runs                                                    | Utilized mock count                                                                                                                                                                                                                                       |
| `RecordSessionCompleted`                       | A record session that actually recorded ends                        | Test count, mock count, duration, clean/aborted status, categorized stop reason                                                                                                                                                                           |
| `RecordedTestSuite`                            | A suite is recorded                                                 | Test-set name, test total, per-kind mock counts                                                                                                                                                                                                           |
| `RecordedMocks`                                | Mocks are recorded                                                  | Per-kind mock counts                                                                                                                                                                                                                                      |
| `RecordedTestAndMocks`, `RecordedTestCaseMock` | Recording activity, batched                                         | Counters flushed periodically instead of one event per mock                                                                                                                                                                                               |

Stop reasons are sent as a small set of categorized values, never as
raw error text.

## What is never sent

- Recorded traffic: request/response bodies, headers, payloads, or
  anything from your test cases and mocks.
- Your code, test source, or application output.
- Secrets, tokens, or credentials of any kind.
- Your raw machine ID, hostname, or username.
- Private git remote URLs (non-public hosts, IP remotes, and local
  paths are dropped before sending; see the envelope table).
- Raw error strings for stop reasons (categorized values only).

## Turn telemetry off

Pass `--disable-tele`, set `DO_NOT_TRACK` to a truthy value, set
`KEPLOY_DISABLETELE=true`, or set `disableTele: true` in `keploy.yml`.
`--disable-tele` and `DO_NOT_TRACK` always turn telemetry off and
cannot turn it back on. `KEPLOY_DISABLETELE` and `disableTele` follow
the usual precedence (flag, then environment, then `keploy.yml`), so
an explicit `KEPLOY_DISABLETELE=false` re-enables telemetry even when
the config file disables it. With telemetry off, Keploy sends
nothing — including no installation ID.

Crash reports follow the same switch: a crash report is only started
when telemetry is on.

## Related

- [Code Privacy & Data Protection](/docs/keploy-explained/keploy-privacy/) — the broader privacy commitments around your code and recordings.
- [Security & Compliance](/docs/keploy-explained/keploy-security/) — how recordings and reports are handled.
