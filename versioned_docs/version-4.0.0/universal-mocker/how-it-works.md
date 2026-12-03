---
id: how-it-works
title: How Universal Mocker works
sidebar_label: How it works
description: "Where each part of Universal Mocker runs, and the loop end to end: record the calls your tests or app make, replay them with the dependencies off, share the recording through Keploy Cloud, and replay it in CI."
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
2. **Record.** Keploy passes each call to the real dependency and saves the call with its answer. In a replay, the dependencies can be off: Keploy answers each call from the recording.
3. **Share.** When you are signed in, Keploy uploads the recording to Keploy Cloud, on a Keploy branch named after your git branch. Your repository keeps only `keploy.yml` and `keploy.lock`, which pins each test to its recordings.
4. **Replay anywhere.** A replay on your machine or in CI downloads what `keploy.lock` pins, answers every call from it, and reports the result to Keploy Cloud.

## The loop

<Lifecycle steps={[
{title: "Record", text: "your tests run against the real dependencies; Keploy saves each call"},
{title: "Check each test", text: "with KEPLOY_PROVEN=1, Keploy replays each test offline before it keeps it"},
{title: "Share", text: "the recording goes to a Keploy branch; keploy.lock pins it"},
{title: "Replay in CI", text: "every pull request runs with the dependencies off"},
]} />

### Record

Run `keploy mock record -c "<your test command>"`. Your tests run against the real dependencies. Keploy sits between the two and saves each outgoing call and its answer.

### Replay

Run `keploy mock replay -c "<your test command>"`. The dependencies can be off. Keploy answers each call with its recorded answer. A call Keploy can't match to any recording gets an error instead of a real answer (`--on-miss fail`, the default), and the replay names it. By default, the run fails when a test fails on that error, and `--strict` fails it on any such call. See [Times, dates and ids that change](./guides/changing-values.md#a-replay-of-the-whole-run) and [Network isolation in replay](./guides/network-isolation.md).

### Check every test on its own

With `KEPLOY_PROVEN=1`, `keploy mock record` also replays each test with the dependencies off before it keeps the recording. A test that doesn't replay is set aside, with the reason and the next step. See [Prove each test offline](./mock-your-tests.md#proven).

### Share and replay in CI

In that mode, when you are signed in, the recordings go to Keploy Cloud, under a Keploy branch named after your git branch. `keploy.yml` must name a Keploy app (`mock.appId`), and you record on a git branch other than main: Keploy never publishes to main. CI replays what `keploy.lock` pins. [keploy.yml and keploy.lock](./guides/keploy-yml-and-lock.md) explains both files.

## Next steps

<CardGrid>
  <Card title="Quickstart: record and replay" href="/docs/server/install/">
    Install Keploy, record your app's calls and replay them, from a terminal.
  </Card>
  <Card title="Quickstart: VS Code" href="/docs/universal-mocker/vscode/">
    Mock your test suite or record your running app, from your editor.
  </Card>
</CardGrid>
