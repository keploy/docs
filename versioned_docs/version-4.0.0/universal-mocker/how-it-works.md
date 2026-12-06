---
id: how-it-works
title: How Universal Mocker works
sidebar_label: How it works
description: "Where each part of Universal Mocker runs, the local path (the default) and the shared path through Keploy Cloud (opt-in), and the loop end to end: record the calls your tests make, replay them with the dependencies off, and replay in CI."
keywords:
  - how keploy works
  - universal mocker architecture
  - keploy mock record
  - keploy mock replay
  - keploy.lock
  - service virtualization
---

Universal Mocker sits between your code and the databases and services it calls. It records each call once, with its answer, and replays it later, so your tests run with those dependencies switched off.

## Where each part runs

<MockerArchitecture />

1. **Your calls go through Keploy.** Your tests run with your own test command, or Keploy starts your app with `keploy record -c`. Keploy sits between them and their dependencies.
2. **Record.** Keploy passes each call to the real dependency and saves the call with its answer.
3. **Replay.** The dependencies can be off: Keploy answers each call from the recording.

Where the recording is kept depends on the path you choose.

## Two paths: local and shared

|                             | Local (the default)                                | Shared (opt-in)                                                            |
| --------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------- |
| Turn it on                  | Nothing to set                                     | Set `KEPLOY_PROVEN=1` when you record and replay                           |
| Keploy account              | Not needed                                         | Needed: you sign in                                                        |
| Where the recording is kept | In your repository, under `keploy/`. You commit it | In Keploy Cloud. Your repository keeps only `keploy.yml` and `keploy.lock` |
| Checks each test on its own | No                                                 | Yes: each test is replayed offline before it's kept                        |
| CI gets the recording from  | Your repository                                    | Keploy Cloud, as `keploy.lock` pins it                                     |

The quickstarts use the local path, so they run with no account. The diagram above shows the shared path, with Keploy Cloud in it.

**`KEPLOY_PROVEN=1`** is an environment variable that switches `keploy mock` to the shared path. "Proven" means Keploy has proved each test: it replayed the test with the dependencies off before it kept the recording.

**A Keploy branch** is a copy of your app's recordings in Keploy Cloud, named after your git branch, the way a git branch is a copy of your code. On the shared path, what you record on a git branch goes to the Keploy branch of the same name, and reaches main's recordings when the pull request merges.

## The loop

<Lifecycle steps={[
{title: "Record", text: "your tests run against the real dependencies; Keploy saves each call"},
{title: "Replay", text: "the tests run again with the dependencies off, answered from the recording"},
{title: "Commit", text: "local path: the recording; shared path: keploy.yml and keploy.lock"},
{title: "Replay in CI", text: "every pull request runs with the dependencies off"},
]} />

### Record

Run `keploy mock record -c "<your test command>"`. Your tests run against the real dependencies. Keploy sits between the two and saves each outgoing call and its answer.

### Replay

Run `keploy mock replay -c "<your test command>"`. The dependencies can be off. Keploy answers each call with its recorded answer. A call Keploy can't match to any recording gets an error instead of a real answer (`--on-miss fail`, the default), and the replay names it. By default, the run fails when a test fails on that error, and `--strict` fails it on any such call. See [Times, dates and ids that change](./guides/changing-values.md#a-replay-of-the-whole-run) and [Network isolation in replay](./guides/network-isolation.md).

### The shared path: check every test, then share

With `KEPLOY_PROVEN=1`, `keploy mock record` also replays each test with the dependencies off before it keeps the recording. A test that doesn't replay is set aside, with the reason and the next step. See [Prove each test offline](./mock-your-tests.md#proven).

When you are signed in, the recordings then go to Keploy Cloud, on the Keploy branch named after your git branch. `keploy.yml` must name a Keploy app (`mock.appId`), and you record on a git branch other than main: Keploy never publishes to main. CI replays what `keploy.lock` pins. [keploy.yml and keploy.lock](./guides/keploy-yml-and-lock.md) explains both files.

## Next steps

<CardGrid>
  <Card title="Quickstart: record and replay" href="/docs/server/install/">
    Install Keploy, record your app's calls and replay them, from a terminal.
  </Card>
  <Card title="Quickstart: VS Code" href="/docs/universal-mocker/vscode/">
    Mock your test suite or record your running app, from your editor.
  </Card>
</CardGrid>
