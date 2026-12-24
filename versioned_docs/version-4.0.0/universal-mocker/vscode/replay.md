---
id: replay
title: Replay from VS Code
sidebar_label: Replay results
pagination_label: Replay results in VS Code
description: "Replay your tests with their dependencies off from VS Code: Safety-Net Home, Replay on Save, the Failure view, the Dashboard, the Testing view, and what a green or red replay shows."
keywords:
  - keploy replay vs code
  - keploy mock replay
  - testing view
  - verdict passed
---

A replay runs your tests again and answers every call they make from the recording. None of your dependencies are contacted, so you can switch them off.

## Replay

1. Stop your dependencies, such as the database and the API your tests call.
2. Select **Replay now** in the Keploy sidebar (or **Replay** during onboarding, or run **Keploy: Replay** from the Command Palette).

The replay runs `keploy mock replay` in a terminal, with `KEPLOY_PROVEN=1`. It reads `keploy.lock`, downloads the recording, and answers recorded calls from it.

If the project's only recordings were made without `KEPLOY_PROVEN=1`, the extension runs `keploy mock replay --local --on-miss fail` instead, on the recordings kept on your machine.

You can also turn on **Replay automatically when I save** in the Safety-Net Home (or run **Keploy: Toggle replay automatically on save**). It is off by default, stored per workspace, debounced, cancels stale save-triggered replays when you save again, and never interrupts an active recording.

## A green replay

When the replay exits 0 and no test failed, its terminal ends with `VERDICT  passed`. On your first passing replay, the sidebar shows the **First green replay** card; selecting **Continue to Keploy** switches to the Safety-Net Home showing **Safe to push** and a green `✓ Keploy` status bar item.

<Screenshot src="/img/vscode-extension/marketplace/341-first-green.png" alt="First green replay card in the Keploy sidebar after an isolated passing replay" />

<Screenshot src="/img/vscode-extension/marketplace/341-home-safe-to-push.png" alt="Safety-Net Home showing Safe to push, Replay now, Replay automatically when I save, and test sets" />

**Replay** marks green from:

- **A replay you start in VS Code**, from the sidebar, Command Palette, Replay on Save, or the Testing view, that exits 0 with no failed test.
- **A replay in your agent's terminal**, once its report carries `runnerExitCode: 0`, covers every unskipped test in `keploy.lock`, and has no failures. After your agent's setup, Replay is often already green.

The green state stays after a window reload, or after you close and reopen VS Code. What clears it: a newer failed replay, a replay outside VS Code whose report lacks `runnerExitCode: 0`, a new record, or a newer `keploy.lock`.

When a later replay passes after an earlier failure, any active replay-failure notification closes automatically.

## The Testing view

VS Code's **Testing** view has a **Keploy (mocked)** section.

- A project whose recordings are in Keploy Cloud shows one row, **Keploy Cloud: _n_ tests**. Run **Test: Run All Tests**, or select the row's run button, and the row turns green or red.
- Under that row, the view lists the failed test names of replays VS Code ran, and the skipped test names from `keploy.lock` (with CLI 3.9.17 or later).
- Recordings kept on your machine with `--local` show one row per recording set, with its tests under it.
- A **Keploy: Replay** from the Command Palette or the sidebar shows its result on the row too.

<Screenshot src="/img/universal-mocker/vscode/09-testing-green.png" alt="The Testing view with the row Keploy Cloud: 2 tests passed, 1/1 in 9.6 seconds" />

## A red replay and the Failure view

Change a test or outgoing dependency call so it breaks, and replay again. Home stays active and switches to **Attention needed** (**Replay failed**), lists files changed in Git since the last green replay, flips the status bar to `✕ Keploy`, and shows a failure notification with direct actions (**See failures**, **Fix with my agent**, **Show terminal**).

<Screenshot src="/img/vscode-extension/marketplace/341-home-broken.png" alt="Safety-Net Home after a break showing Attention needed, changed files since last green replay, and the red status bar" />

**The Failure view:** select **See what broke** in Home, click `✕ Keploy` in the status bar, or run **Keploy: See what broke** to open the Failure editor panel beside your code.

<Screenshot src="/img/vscode-extension/marketplace/341-failure-view.png" alt="Keploy Failure view editor panel beside price.test.js showing Dependency call changed and recovery actions" />

Depending on the failure source, the Failure view shows:

- Changed dependency calls or side-by-side response diffs (recorded vs actual) with headers forgiven as noise,
- Set-level app-startup or runner faults,
- Direct recovery actions: **Fix with my agent** (or **Copy a fix prompt**), **Update test and replay** / **The new behavior is right: record again**, and **Ignore this field from now on** (on API-test reports).

**The replay's terminal** ends with the CLI summary (`FAILED` names the test, and `VERDICT` gives the exit code of your test command):

```output
keploy: docs-vscode-orders: 2 test(s) ran: 1 passed, 1 failed (0 held by keploy), 0 skipped by the test; 0 quarantined (skipped by keploy)
FAILED  .::TestTotalInUSD: the test failed
MOCKED  .::TestTotalInUSD: [::1]:5432 (mocked: if this is your app, start it from the runner, then re-record)
MOCKED  .::TestTotalInEUR: [::1]:5432 (mocked: if this is your app, start it from the runner, then re-record)
VERDICT  failed: the test command exited 1
```

Your test runner's own failure output is above those lines.

**The Testing view and Test Results view:** the **Keploy Cloud** (or local set) row turns red, with the failed tests listed under it; selecting a red row opens its `FAILED` and `VERDICT` message in Test Results.

## The Dashboard

Select **Open dashboard** in Home or run **Keploy: Open dashboard** to inspect your recent replay history:

<Screenshot src="/img/vscode-extension/marketplace/341-dashboard.png" alt="Keploy Dashboard editor panel showing 7-day replay KPIs and the replay history bar chart" />

- **Weekly KPIs:** total replays in the last 7 days, how many caught a failing test, and latest replay duration.
- **Last 20 replays chart:** interactive bar chart with keyboard focus and an accessible data table.
- **Progressive CLI-backed details:** offline code coverage (when reported by CLI 3.10.0+) and a Dependency Map (when call counts by kind are present) appear automatically and stay hidden when absent.

## A call with no recording

A test can also fail because it makes a call the recording doesn't have. Keploy doesn't send the call to the real dependency: the terminal names the call and says what to do. Start the dependencies and [record](/universal-mocker/vscode/#record-your-tests) again. [Step 5 of the Go quickstart](/universal-mocker/quickstarts/go/#step-5-add-a-test-and-see-a-call-with-no-recording) shows the output.

## Troubleshooting

- **"Keploy: there is nothing to replay yet".** Record your tests first with **Keploy: Record**.
- **"A Keploy replay is already running".** A replay you started is still active in its terminal. Wait for it to end, then start the new one; you can start the next run as soon as the previous one ends, even while Keploy is still reading status.
- **Replay green doesn't tick after your agent's replay.** It ticks only when that replay's report carries `runnerExitCode: 0`, covers every unskipped test in `keploy.lock` and has no failures. Otherwise, run **Keploy: Replay** in VS Code.
- **A Testing view item never turns green.** An item passes only when the replay you started exited 0 and its result says no test failed. A run whose result is missing, or replaced by a later replay of the same set, isn't marked passed.

Next: [Stage and commit](/universal-mocker/vscode/#stage-and-commit).
