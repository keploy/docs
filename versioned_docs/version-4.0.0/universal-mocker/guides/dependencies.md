---
id: dependencies
title: Notes for each dependency
sidebar_label: Dependencies
description: How the Universal Mocker tells your databases, queues and services apart, how it reads encrypted connections, and what to know about PostgreSQL, MySQL, Redis and Amazon SQS when you record and replay your tests with keploy mock. Read from the Keploy 3.9.4 code.
tags:
  - mocks
  - dependencies
  - replay
keywords:
  - keploy mock
  - dependencies
  - postgresql
  - mysql
  - redis
  - amazon sqs
  - tls
  - service virtualization
---

# Notes for each dependency

The [overview](../overview.md#check-what-it-supports) lists the dependencies
Keploy records and replays on Linux, macOS and Windows. This page says what to
know about some of them. It describes Keploy 3.9.4, as its code is written, and
Keploy 3.9.25 for Redis and Amazon SQS on macOS and Windows.

## How Keploy tells dependencies apart

- Keploy looks at the first bytes of each connection, not at its port. Your
  database or service can listen on any port.
- It tries the protocols it knows in a fixed order, and uses the first one
  that matches.
- A MySQL server speaks first, so Keploy recognizes MySQL from the server's
  greeting.
- A connection that matches no protocol is saved as raw bytes (generic TCP). It
  replays only when your tests send matching bytes (after any learned noise).
  On a long-lived generic TCP connection, if no single test wholly contains the
  connection's first exchange, that exchange stays shared across the session
  rather than being scoped to and judged against an individual test.

## Encrypted connections

On Linux and macOS, when a connection starts a TLS handshake, Keploy answers it
with a certificate from its own certificate authority (CA), then reads the
protocol inside. This is how Keploy reads HTTPS calls and other TLS connections
on those platforms.

On Windows (from Keploy 3.13.0, and passively without routing Java or .NET
connections through a proxy or adding a JDK truststore from 3.13.1), Keploy
adds no certificate to Windows or to your JDK: Java (Java 8 or later) and .NET
record HTTPS and TLS connections to PostgreSQL, MySQL, and MongoDB in-process
and trust no Keploy certificate, while Node.js, Python, and Go (1.27 or later)
record and replay outgoing HTTPS using Keploy's per-run CA.

You don't install or trust a CA yourself. Keploy handles it for each run, as
[HTTPS: do I need to trust Keploy's certificate?](/docs/keploy-explained/common-errors/#https-ca)
explains.

## PostgreSQL

At replay, Keploy answers the login itself:

- It accepts TLS when the server accepted it at record, and refuses it when the
  server refused it.
- It lets the client in without checking its password.

**SQL constants and simple-protocol queries.** Exact matching compares constants
and literal types written directly into SQL text — both for extended-protocol
statements (`LIMIT 10`, `status = 'active'`) and for simple-protocol queries
(such as `lib/pq` with no arguments or `pgx` simple mode: `SET search_path TO 'tenant_a'`, `CALL f(1)`, `INTERVAL '1' DAY`, type modifiers, typed literals,
and `BEGIN` options). A statement whose constants differ misses instead of being
answered from another recording, and `BEGIN` with options is answered from its
recording rather than synthesized. Under `keploy mock replay` (which does not
modify recordings in place), pre-upgrade recordings that do not hold those
constants miss with a message to re-record with `keploy mock record`; under
`keploy test` and `keploy record`, pre-upgrade recordings migrate automatically
during the one-time learning pass. Statements without embedded constants or
with only plain string binds are unaffected. Statements whose SQL text is not
valid UTF-8 are not answered because their constants cannot be parsed.

## gRPC and protobuf

When comparing gRPC responses without `--proto-file` or `--proto-dir`, Keploy
decodes messages with `protoscope` and compares repeated fields in order (both
at the top level and nested; distinct fields may appear in any order). Because
Go map fields serialize on the wire as repeated fields in non-deterministic
order, a test that sends a map field can fail intermittently without a schema;
pass `--proto-file` (or `--proto-dir`) to compare protobuf messages by schema.

## MySQL

At replay, Keploy answers the login from the recording:

- It doesn't compare the password the client sends.
- When the recording holds both a refused login and an accepted one for the
  same server, the replay lets the login in.

## Redis

The Keploy CLI records and replays Redis on Linux, and from Keploy 3.9.25 on
macOS and Windows too. The open-source `keploy` (installed with `--oss`) doesn't,
as [Mock your tests](../mock-your-tests.md) says.

A worker that waits on a blocking pop (`BLPOP`, `BRPOP`, `BLMOVE`,
`BRPOPLPUSH`, `BLMPOP`, `BZPOPMIN`, `BZPOPMAX`, `BZMPOP`, or `XREAD` and
`XREADGROUP` with `BLOCK`) is often still waiting when the recording ends. By
default:

- That last pop, which the recording holds with no answer, stands for at most
  one pop at replay, in whichever test it comes.
- No test fails when the replay's worker doesn't send that pop.
- A pop that got an answer, a timeout included, is checked in the test that
  recorded it, like any other call.

## Amazon SQS

Keploy understands SQS calls on Linux, and from Keploy 3.9.25 on macOS and
Windows too. By default, a queue consumer's polls (`ReceiveMessage`) replay
this way:

- A poll that found no message answers at most one poll. No test fails
  because the consumer polled fewer times at replay, where every answer comes
  at once.
- A poll after every recorded one is answered as a poll that found no message.
- The messages of a recorded poll are delivered once in each test set. If the
  consumer polls again and that recording would answer it a second time, the
  replay answers that the poll found no message, as SQS does once a message is
  received and deleted.
- A poll that delivered messages, or that got an error, is checked in the test
  that recorded it, like any other call.

## See also

- [Check what it supports](../overview.md#check-what-it-supports): each
  dependency on Linux, macOS and Windows.
- [Network isolation in replay](./network-isolation.md): what a replay does
  with a call the recording doesn't have.
- [Times, dates and ids that change](./changing-values.md): what a replay does
  with a value that is new on every run.
- [Troubleshooting](../troubleshooting.md): symptoms, causes and fixes.
