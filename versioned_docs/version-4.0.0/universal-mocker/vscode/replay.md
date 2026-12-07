---
id: replay
title: Replay from VS Code
sidebar_label: Replay results
pagination_label: Replay results in VS Code
description: "Replay your tests with their dependencies off from VS Code: Keploy: Replay, the Testing view, what a green and a red replay look like, and when Replay green ticks."
keywords:
  - keploy replay vs code
  - keploy mock replay
  - testing view
  - verdict passed
---

A replay runs your tests again and answers every call they make from the recording. None of your dependencies are contacted, so you can switch them off.

## Replay

1. Stop your dependencies, such as the database and the API your tests call.
2. Run **Keploy: Replay** from the Command Palette, or select **Replay green** in the checklist while it isn't ticked.

The replay runs `keploy mock replay` in a terminal, with `KEPLOY_PROVEN=1`. It reads `keploy.lock`, downloads the recording, and answers every call from it.

If the project's only recordings were made without `KEPLOY_PROVEN=1`, the extension runs `keploy mock replay --local --on-miss fail` instead, on the recordings kept on your machine.

## A green replay

When the replay exits 0 and no test failed, its terminal ends with `VERDICT  passed`, and the checklist ticks **Replay green**.

<Screenshot src="/img/universal-mocker/vscode/08-replay-green.png" alt="The checklist with Replay green ticked, and the replay's terminal ending with VERDICT passed" />

**Replay green** ticks from:

- **A replay you start in VS Code**, with **Keploy: Replay** or from the Testing view, that exits 0 with no failed test.
- **A replay in your agent's terminal**, once its report carries `runnerExitCode: 0`, covers every unskipped test in `keploy.lock`, and has no failures. After your agent's setup, the tick is often already there.

The tick stays after a window reload, or after you close and reopen VS Code. What clears it: a newer failed replay, a replay outside VS Code whose report lacks `runnerExitCode: 0`, a new record, or a newer `keploy.lock`.

## The Testing view

VS Code's **Testing** view has a **Keploy (mocked)** section.

- A project whose recordings are in Keploy Cloud shows one row, **Keploy Cloud: _n_ tests**. Run **Test: Run All Tests**, or select the row's run button, and the row turns green or red.
- Under that row, the view lists the failed test names of replays VS Code ran, and the skipped test names from `keploy.lock` (with CLI 3.9.17 or later).
- Recordings kept on your machine with `--local` show one row per recording set, with its tests under it.
- A **Keploy: Replay** from the Command Palette or the sidebar shows its result on the row too.

<Screenshot src="/img/universal-mocker/vscode/09-testing-green.png" alt="The Testing view with the row Keploy Cloud: 2 tests passed, 1/1 in 9.6 seconds" />

## A red replay

Change one test so it fails, for example the value it expects, and replay again. VS Code shows the failure in three places.

**The replay's terminal** ends with the result. `FAILED` names the test, and `VERDICT` gives the exit code of your test command:

```output
keploy: docs-vscode-orders: 2 test(s) ran: 1 passed, 1 failed (0 held by keploy), 0 skipped by the test; 0 quarantined (skipped by keploy)
FAILED  .::TestTotalInUSD: the test failed
MOCKED  .::TestTotalInUSD: [::1]:5432 (mocked: if this is your app, start it from the runner, then re-record)
MOCKED  .::TestTotalInEUR: [::1]:5432 (mocked: if this is your app, start it from the runner, then re-record)
VERDICT  failed: the test command exited 1
```

Your test's own failure message is above these lines, in your test command's output.

<Screenshot src="/img/universal-mocker/vscode/10-red-terminal.png" alt="The end of the red replay's terminal: FAILED .::TestTotalInUSD: the test failed, the MOCKED lines, and VERDICT failed: the test command exited 1" />

**The Testing view:** the **Keploy Cloud** row turns red, with the failed test listed under it by name.

**The Test Results view:** select the red row to see its message, which ends with the `FAILED` and `VERDICT` lines.

<Screenshot src="/img/universal-mocker/vscode/11-red-results.png" alt="The Testing view with the Keploy Cloud row red, and the Test Results view with the row's message and its FAILED and VERDICT lines" />

The extension shows no diff view of its own. The difference is in your test's failure message, as when you run the tests without Keploy.

Once setup is done, the sidebar's **Fix with my agent** hands the failing or skipped tests, or the last replay's failure summary, to your coding agent. See [the everyday view](/universal-mocker/vscode/#the-everyday-view).

## A call with no recording

A test can also fail because it makes a call the recording doesn't have. Keploy doesn't send the call to the real dependency: the terminal names the call and says what to do. Start the dependencies and [record](/universal-mocker/vscode/#record-your-tests) again. [Step 5 of the Go quickstart](/universal-mocker/quickstarts/go/#step-5-add-a-test-and-see-a-call-with-no-recording) shows the output.

## Troubleshooting

- **"Keploy: there is nothing to replay yet".** Record your tests first with **Keploy: Record**.
- **"A Keploy replay is already running".** A replay you started is still active in its terminal. Wait for it to end, then start the new one; you can start the next run as soon as the previous one ends, even while Keploy is still reading status.
- **Replay green doesn't tick after your agent's replay.** It ticks only when that replay's report carries `runnerExitCode: 0`, covers every unskipped test in `keploy.lock` and has no failures. Otherwise, run **Keploy: Replay** in VS Code.
- **A Testing view item never turns green.** An item passes only when the replay you started exited 0 and its result says no test failed. A run whose result is missing, or replaced by a later replay of the same set, isn't marked passed.

Next: [Stage and commit](/universal-mocker/vscode/#stage-and-commit).
