---
id: overview
title: Universal Mocker — service virtualization for the tests you already have
sidebar_label: Overview
pagination_label: Universal Mocker overview
description: Keploy's Universal Mocker records the database, queue and API calls your own test suite makes, then replays them so go test, pytest, Jest, JUnit or Playwright runs with those dependencies switched off. Service virtualization with no mock code to write.
tags:
  - universal mocker
  - service virtualization
  - mocks
  - mocking
  - keploy mock
keywords:
  - universal mocker
  - service virtualization
  - dependency mocking
  - keploy mock record
  - keploy mock replay
  - mock database calls
  - offline tests
---

# Universal Mocker

**Universal Mocker** is Keploy's service virtualization for the tests you
already have. You run your own test command under `keploy mock record` once,
with the real dependencies up. Keploy saves every call your tests make to
databases, queues and other services, with each answer. After that,
`keploy mock replay` runs the same command with those dependencies switched off
and answers each call from the recording.

You write no mock code, and you change no test. Your test framework still
decides which tests pass. [Keploy terms](/docs/concepts/keploy-terms/) explains
the words these pages use.

![Record once against the real dependencies, then replay with them switched off](/img/universal-mocker/record-replay.svg)

<AgentPrompt>

I want my own test suite to pass with its databases, queues and APIs switched off, using Keploy's Universal Mocker, from zero to a first green `keploy mock replay`. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: run `keploy --version`, check my OS, find my repo's language, framework and test command (TEST_COMMAND), the dependencies my tests call, and whether Docker Compose starts them. Check each dependency against the page's dependency table and tell me about any that would only be saved as raw bytes.
2. Pick the quickstart that matches my stack, read it, and tell me which one and why: Go (https://keploy.io/docs/universal-mocker/quickstarts/go.md), Python and pytest (https://keploy.io/docs/universal-mocker/mock-quickstart.md), Node.js and Jest (https://keploy.io/docs/universal-mocker/quickstarts/jest.md), Java with JUnit and Maven (https://keploy.io/docs/universal-mocker/quickstarts/java.md), Playwright (https://keploy.io/docs/universal-mocker/quickstarts/playwright.md), or services started by Docker Compose (https://keploy.io/docs/universal-mocker/quickstarts/docker-compose.md).
3. If Keploy is missing, install it with that quickstart's install command and tell me what you installed.
4. Ask me only what you can't find out yourself, and explain each choice in one line: keep recordings in my repo with `--local` (no Keploy account), or in Keploy Cloud (I sign in, `keploy.yml` names an app, and I record on a git branch other than main).
5. With my dependencies up, run TEST_COMMAND once on its own, then record with `keploy mock record --local -c "TEST_COMMAND"`, using that quickstart's exact command for my stack, and show me the output.
6. With the dependencies off (ask me before you stop any), replay with `keploy mock replay --local -c "TEST_COMMAND"`. If a call has no recording, show me the `Mock mismatch` line and fix it the way the quickstart says.
7. Check it worked: with the dependencies off, my tests pass, the `mock replay summary` line shows `"missed": 0`, and Keploy prints `this replay ran with every dependency answered from the recording`.
8. Tell me what you did and what changed, and what to commit (`keploy.yml` and the `keploy/` folder), then offer the next step: proving each test offline (https://keploy.io/docs/universal-mocker/mock-your-tests.md) or running the replay in CI (https://keploy.io/docs/universal-mocker/guides/ci.md).

Stop and ask me before you sign in to Keploy, stop my services, delete files, or commit. When sign-in or `sudo` needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## Understand how it works

1. **Record.** Run `keploy mock record -c "<your test command>"`. Your tests run
   against the real dependencies. Keploy sits between the two and saves each
   outgoing call and its answer.
2. **Replay.** Run `keploy mock replay -c "<your test command>"` with the
   dependencies off. Keploy answers each call from the mocks. A call with no
   matching mock gets an error, and the replay names it. See
   [Calls the recording doesn't have](#calls-the-recording-doesnt-have).
3. **Check every test on its own (optional).** With `KEPLOY_PROVEN=1`,
   `keploy mock record` also replays each test with the dependencies off before
   it keeps the recording. A test that doesn't replay is filtered, with the
   reason and the next step. See
   [Prove each test offline](./mock-your-tests.md#proven).
4. **Share.** In that mode, when you are signed in, the recordings go to Keploy
   Cloud, under a Keploy branch named after your git branch. Two things must be
   true:

   - `keploy.yml` names a Keploy app (`mock.appId`). Run `keploy app create`
     first, or record once with `--app <name>`.
   - You record on a git branch other than main. Keploy never publishes to
     main: switch to a branch first (`git switch -c <name>`), or pass
     `--branch <name>`.

   Your repository holds only `keploy.yml` and `keploy.lock`, which pins each
   test to its recordings. CI replays what `keploy.lock` pins.
   [keploy.yml and keploy.lock](./guides/keploy-yml-and-lock.md) explains both.

### Calls the recording doesn't have

- A call Keploy can't match to any recording gets an error instead of a real
  answer (`--on-miss fail`, the default), and the replay names it.
- By default, the run fails when a test fails on that error. `--strict` fails
  it on any such call.
- In a replay of the whole run, Keploy 3.9.4 and later can answer a call with
  a new id from a similar recorded call. See
  [Times, dates and ids that change](./guides/changing-values.md#a-replay-of-the-whole-run).
- A DNS lookup the recording doesn't have doesn't fail a replay, and other UDP
  (not DNS) isn't intercepted. See
  [Network isolation in replay](./guides/network-isolation.md).

## Choose the right Keploy product

| Pick this if…                                                                                                 | Product                                                 |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| You already have tests (unit, integration, e2e) and want them to run without their databases, queues and APIs | **Universal Mocker** (`keploy mock`), this section      |
| You want a complete regression suite built from real traffic, without writing tests                           | [Traffic Replay](/docs/traffic-replay/overview/)        |
| You want UI tests built from what real users do in your web app                                               | [UI Testing](/docs/running-keploy/ui-capture/)          |
| You want API tests generated with AI from a schema, a collection or live traffic                              | [API Testing](/docs/running-keploy/api-test-generator/) |

The difference between the first two is who owns the tests. With Universal
Mocker, your team writes the tests, and Keploy records and mocks what they
call. With Traffic Replay, Keploy builds the tests from an environment's
traffic.

To record a single running app on your own machine with `keploy record` and
`keploy test` instead of wrapping an existing test suite, see Traffic Replay's
[Local quickstart](/docs/traffic-replay/quickstart/local/) (Linux, macOS, and
[Windows](/docs/traffic-replay/run-locally/windows/)).

## Check what it supports

**Test commands.** Any command that runs your tests: `go test`, `pytest`,
`npx jest`, `mvn test`, `npx playwright test`, or a shell script. Keploy wraps
the command and doesn't need to know the framework.

**Per-test checks** (`KEPLOY_PROVEN=1`) need each test to say where it starts
and ends:

- **Go:** [`github.com/keploy/go-sdk/v3`](https://pkg.go.dev/github.com/keploy/go-sdk/v3/keploytest).
- **Playwright:** [`@keploy/playwright`](https://www.npmjs.com/package/@keploy/playwright).
- **Any other framework:** two HTTP calls per test, as
  [Per-test scoping](./mock-your-tests.md#per-test-scoping-optional) shows.

**Platforms.**

| Platform      | Record and replay | Per-test checks (`KEPLOY_PROVEN=1`) | Notes                                                                                                                                                   |
| ------------- | ----------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Linux         | Yes               | Yes                                 | Keploy's agent runs as root; Keploy starts it with sudo.                                                                                                |
| macOS         | Yes               | Yes                                 | Apple silicon, and Intel Macs from Keploy 3.9.23 via the install script (Homebrew is Apple silicon only). No sudo or admin rights needed.               |
| Docker        | Yes               | Not yet                             | Pass a `docker run` or `docker compose` command.                                                                                                        |
| Windows (x64) | Yes               | Yes                                 | Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later, with Keploy 3.13.0 or later. No administrator needed (use WSL on Arm). |

**Dependencies** in Keploy 3.9.25 and later (for outgoing HTTPS from Go on
Windows, use Go 1.27 or later). Before 3.9.25, Redis, Kafka, Apache Pulsar and
Amazon SQS need Linux: on macOS and Windows, those versions save Redis, Kafka
and Pulsar calls as raw bytes, and SQS calls as plain HTTPS calls.

| Dependency             | Linux | macOS | Windows                         |
| ---------------------- | ----- | ----- | ------------------------------- |
| HTTP and HTTPS, HTTP/2 | Yes   | Yes   | Yes (Go apps: Go 1.27 or later) |
| GraphQL                | Yes   | Yes   | Yes                             |
| gRPC                   | Yes   | Yes   | Plain-TCP (h2c)                 |
| PostgreSQL             | Yes   | Yes   | Yes                             |
| MySQL                  | Yes   | Yes   | Yes                             |
| MongoDB                | Yes   | Yes   | Yes                             |
| Redis                  | Yes   | Yes   | Yes                             |
| Kafka                  | Yes   | Yes   | Yes                             |
| Amazon DynamoDB        | Yes   | Yes   | Yes                             |
| Amazon SQS             | Yes   | Yes   | Yes                             |
| Aerospike              | Yes   | Yes   | Yes                             |
| Couchbase              | Yes   | Yes   | Yes                             |
| Memcached              | Yes   | Yes   | Yes                             |
| Apache HBase           | Yes   | Yes   | Yes                             |
| Apache Pulsar          | Yes   | Yes   | Yes                             |
| Apache ZooKeeper       | Yes   | Yes   | Yes                             |

A call to any other TCP service is saved as raw bytes. It replays only when
your tests send exactly the same bytes again.
[Notes for each dependency](./guides/dependencies.md) says what to know about
some of them.

## Use it from VS Code

The [Keploy VS Code extension](/docs/universal-mocker/vscode/)
installs the Keploy CLI, signs you in, and hands the project setup to your
coding agent (Claude Code's extension or `claude` CLI, GitHub Copilot, or
Cursor's agent). Then you record, replay, review, and wire CI from the editor:
**Wire CI** writes a GitHub Actions workflow for Go and Node projects, and gives
Keploy's CI recipe (`keploy mock ci`, Keploy CLI 3.9.13 or later) for every
other language and CI system (GitLab CI, Jenkins, Bitbucket, CircleCI, Azure,
and the rest).

Not on VS Code? Install Keploy's mocking skill for your coding agent with
`keploy skill install mock`, and ask the agent to set it up:
[Coding agents](./guides/coding-agents.md) shows how.

## Next steps

- [Go quickstart](./quickstarts/go.md): run `go test` without PostgreSQL or an
  HTTP API, then check each test on its own.
- [Python quickstart](./mock-quickstart.md): run `pytest` without the API it
  calls, with no Keploy account.
- [Node.js quickstart](./quickstarts/jest.md): run Jest without the API it
  calls, with no Keploy account.
- [Java quickstart](./quickstarts/java.md): run JUnit tests with `mvn test`
  without the API they call, with no Keploy account.
- [Playwright quickstart](./quickstarts/playwright.md): run a Playwright
  end-to-end suite without the API your web app calls, with no Keploy account.
- [Docker Compose quickstart](./quickstarts/docker-compose.md): record the
  PostgreSQL and Redis calls of a `pytest` suite, then run it with the compose
  stack down.
- [VS Code extension](/docs/universal-mocker/vscode/): install the extension, let
  your coding agent set the project up, then record, replay, see a red test,
  and wire CI.
- [Keploy Cloud walkthrough](./walkthroughs/dashboard.md): find a branch's
  recordings, review a pull request's changes, and merge them into main.
- [Mock your own tests](./mock-your-tests.md): every option, per-test checks,
  and sharing with your team.
- [keploy.yml and keploy.lock](./guides/keploy-yml-and-lock.md): what to
  commit, and how the lock pins your recordings.
- [Branches and pull requests](./guides/branches-and-prs.md): how recordings
  follow git branches, pull requests and merges.
- [Partial re-record](./guides/partial-re-record.md): record a new test, or
  re-record a changed one, without running the whole suite again.
- [Run the replay in CI](./guides/ci.md): the GitHub Actions workflow, its
  read-only CI key, and what any other CI job needs.
- [Network isolation](./guides/network-isolation.md): what a replay keeps
  from the real network, and how to let a call out on purpose.
- [Times, dates and ids that change](./guides/changing-values.md): what a
  replay does when a test sends a value that is new on every run.
- [Start-up calls and background work](./guides/background-workers.md): which
  test a replay answers the calls your app makes at start-up, for a cached
  token or from a poller.
- [Coding agents](./guides/coding-agents.md): install Keploy's mocking skill
  for Claude Code, Cursor, Codex, GitHub Copilot or Antigravity, and let your
  agent record and replay.
- [Features](./features.md): every capability, with a link to the page that
  shows it.
- [Troubleshooting](./troubleshooting.md): what a failing record or replay
  prints, and how to fix it.
- [Reference](./reference.md): every `keploy mock` command and flag, the
  `keploy.yml` keys, environment variables and exit codes.
- [CLI commands](/docs/running-keploy/cli-commands/): the full `keploy` command
  list.
