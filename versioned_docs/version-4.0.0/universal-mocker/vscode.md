---
id: vscode
title: "Quickstart: Keploy in VS Code"
sidebar_label: VS Code extension
pagination_label: "Quickstart: VS Code extension"
pagination_prev: universal-mocker/how-it-works
description: "Set up Keploy from the VS Code extension: install it, sign in, then mock your test suite's dependencies or record your running app, and replay with the dependencies off."
keywords:
  - keploy vs code extension
  - keploy.keployio
  - vscode mocks
  - record and replay vscode
  - ai coding agents
interface_switch: paths
---

The **Keploy VS Code extension** (listed as **Keploy: API Testing, Mocks & Service Virtualization**, ID `keploy.keployio`) installs the Keploy CLI, signs you in, and runs Keploy from your editor. Pick what you want to do above. Every step below follows your pick. New to Universal Mocker? [Learn how it works](/universal-mocker/overview/) first.

<TestSuite>

**Universal Mocker: mock your test suite.** Your tests call a database or an API. Keploy records those calls once, then answers them from the recording, so the same suite runs with none of those dependencies running. Your coding agent does the setup.

<RecordReplayDiagram />

</TestSuite>

<RunningApp>

**Record my running app.** No tests yet? Keploy starts your app, records each API call it serves as a test, and each call it makes to a database or service as a mock. Then it replays the calls as tests, with those dependencies off.

</RunningApp>

<TestSuite>

<QuickstartSummary
needs={<>VS Code 1.125 or later, a coding agent (Claude Code, GitHub Copilot or Cursor), a free Keploy account, and a Git repository with tests that call a database or an API. Platform details are under <a href="#requirements">Requirements</a>.</>}
done={<>The replay ends with <code>VERDICT passed</code>, the sidebar shows the <strong>First green replay</strong> card, and <strong>Continue to Keploy</strong> opens the <strong>Safe to push</strong> Home view with your dependencies switched off.</>}
/>

</TestSuite>

<RunningApp>

<QuickstartSummary
needs={<>VS Code 1.125 or later, a free Keploy account, and an app you can start with one command. Platform details are under <a href="#requirements">Requirements</a>.</>}
done={<><strong>Keploy: Replay my app's recording as tests</strong> replays every recorded request and its tests pass.</>}
/>

</RunningApp>

## Requirements {#requirements}

| Requirement    | Details                                                                                                                                                                                                                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Editor         | VS Code 1.125 or later.                                                                                                                                                                                                                                                                                        |
| Coding agent   | Claude Code (its VS Code extension or the `claude` CLI) or GitHub Copilot in VS Code, or Cursor's agent in Cursor.                                                                                                                                                                                             |
| Keploy account | A free account. You sign in from the extension.                                                                                                                                                                                                                                                                |
| Linux          | x86-64 or arm64, with Linux kernel 5.10 or later.                                                                                                                                                                                                                                                              |
| macOS          | macOS 13 (Ventura) or later, on Apple silicon, or on an Intel Mac from Keploy CLI 3.9.23.                                                                                                                                                                                                                      |
| Windows        | Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on an x64 PC, with extension 3.5.1 or later and Keploy CLI 3.13.0 or later (installed by the extension; initial Windows support started in 3.1.9). Use WSL on Arm. See [Run it on Windows](/universal-mocker/vscode/windows/). |
| Project        | A Git repository with tests that call a database or an API.                                                                                                                                                                                                                                                    |
| Disk           | 300 to 400 MB in your home folder for the CLI, depending on your platform.                                                                                                                                                                                                                                     |

:::tip On Windows with an extension older than 3.1.9?

If you see **"Windows support is coming soon"**, **"comes in the next release"**, or **"Keploy runs on Windows from Keploy CLI 3.9.19 … keploy.io could not be reached"**, your extension is older than 3.1.9. Open **Extensions** (`Ctrl+Shift+X`), select **Keploy**, select **Update** (or **Restart Extensions**), then run **Developer: Reload Window** from the Command Palette. More in [Run it on Windows](/universal-mocker/vscode/windows/#troubleshooting).

:::

## Set it up

<Steps>

### Install the extension

1. In VS Code, open the **Extensions** view and search for **Keploy**.
2. Select **Install** on **Keploy: API Testing, Mocks & Service Virtualization** (ID `keploy.keployio`).
3. Select the **Keploy** icon in the Activity Bar. The **Keploy** sidebar opens on the five-step onboarding journey (**Install**, **Sign in**, **Project**, **Record**, **Replay**), with the classic checklist available anytime under **Setup steps**.

Or install it from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=keploy.keployio), or from a terminal:

```bash
code --install-extension keploy.keployio
```

**The CLI downloads by itself.** The **Install** card (and the status bar) shows real download progress with a **Cancel** button, and advances to **Sign in** once the CLI is ready. It needs no admin rights. If you cancelled it, run **Keploy: Install or update the CLI**. A cancelled or dropped download keeps its bytes for 24 hours, so trying again resumes where it stopped.

Where the CLI goes, and how to update or pin it: [The Keploy CLI](/universal-mocker/vscode/commands-and-settings/#the-keploy-cli).

### Sign in

Every step after the CLI download waits for sign-in. On a fresh install, the **Sign in** card (and a one-time **Sign in** prompt once the CLI is ready) starts browser sign-in with one link.

1. Select **Sign in** on the card, or run **Keploy: Sign in**.
2. VS Code asks **Do you want Code to open the external website?** Select **Open**. Keploy's sign-in page opens in your browser.
3. Sign in, then select **Connect**. Your browser hands the sign-in back to VS Code automatically, with no code to copy. Your browser may ask before it opens the editor.

VS Code shows **Signed in as _your email_** (with a **Not you?** button) and advances to the **Project** step.

This one-link flow works in desktop VS Code (WSL, Remote-SSH, Dev Containers and Tunnels included) with Keploy CLI 3.9.26 or later.

- **The browser doesn't return.** Select **Keploy: Sign in** in the status bar (or **Open browser again** / **Copy link** on the card). After a minute, it also offers **Use a code instead**.
- **The link expires.** It lasts 15 minutes at most. VS Code then shows **The sign-in link expired.** with **Sign in again**.

**Device-code fallback.** In a web editor, on a local Linux desktop without an `x-scheme-handler` registered for the editor, when you choose **Use a code instead**, or with a CLI pinned below 3.9.26, VS Code shows a one-time code (`XXXX-XXXX`) on the **Sign in** card and opens `https://app.keploy.io/activate`. Sign in, enter the code, and approve only a sign-in you started yourself.

- **One session for everything.** The CLI stores the session, so the extension, your terminal and your agent share it. A `keploy login` in a terminal signs the extension in too.
- **Self-hosted Keploy.** Select **Use your company's Keploy** on the card or run **Keploy: Sign in to a self-hosted Keploy**. It asks for your server's URL (its k8s-proxy) and an API key from its Keploy Console.

<TestSuite>

### Detect your project and hand setup to your agent

The **Project** card reads your workspace and shows the detected language, test framework, and test command.

Select **Set up with \<agent\>** (or **Set up Keploy with my agent**, or **Set up project with your agent** under **Setup steps**). Your agent sets `mock.command` in `keploy.yml`, adds the test-side hook, records once against your real dependencies, and replays until green. If you prefer to set `mock.command` yourself without an agent, edit `keploy.yml` directly or select **Record** and choose **Set mock.command** when prompted.

[Set up with your agent in detail](/universal-mocker/vscode/set-up-with-agent/)

### Record your tests

Your agent records once during setup. Record again yourself whenever you add or change a test.

1. Start your dependencies, such as the database and the API your tests call.
2. Select **Record** on the **Record** card (or **Record again** from Home, or run **Keploy: Record**).
3. On `main` or `master`, the extension offers a work branch. Select **Create keploy/_name_ and record**. Keploy never records on the default branch, so CI replays only what was reviewed.
4. The extension runs `KEPLOY_PROVEN=1 keploy mock record --lock keploy.lock` in a terminal while the sidebar shows an elapsed run clock (and live test/dependency counters when the CLI emits progress events). From extension 3.5.1, stopping a recording or replay sends **Ctrl+C** first and shows **Stopping…** in the status bar and sidebar so mocks, tests, and reports finish saving cleanly; if a run is still stopping after 10 seconds, VS Code offers **Force stop**.

   One case differs. If the project's only recordings were made without `KEPLOY_PROVEN=1` (for example, with `keploy mock record --local` typed in a terminal), the extension stays on that path: it runs `keploy mock record --local`, with no `--lock` and no `KEPLOY_PROVEN=1`. Those recordings stay on your machine, and they carry no per-test results.

The terminal ends with lines like these:

```text
keploy: commit keploy.lock with your change
keploy: keploy.lock is not listed in Keploy Cloud: the pin of app <app id> is off, ...
keploy: committed keploy/docs-vscode-orders and its skip lines (pinned in keploy.lock): 2 replayable, 0 quarantined
```

- **The first line** asks you to commit `keploy.lock`. [Stage and commit](#stage-and-commit) does that.
- **The second line** shows while the app's recording pin is off. See [Turn on the app's recording pin](/universal-mocker/guides/keploy-yml-and-lock/#turn-on-the-apps-recording-pin).
- **The last line** says how many tests replay from the recording, and how many were filtered.

The recording itself goes to Keploy Cloud. `keploy.lock`, in your repository, pins each test to it.

### First green replay

1. Stop your dependencies.
2. Select **Replay** on the **Replay** card, or run **Keploy: Replay**.

The replay runs `keploy mock replay` and answers recorded calls from the recording. When it exits 0 with no failed test (`VERDICT  passed`), the sidebar shows the **First green replay** card with elapsed time, isolation status, **Run these on every push** (Wire CI), and **Continue to Keploy** to enter the Safety-Net Home. A green replay in your agent's terminal ticks Replay too. [Replay results](/universal-mocker/vscode/replay/#a-green-replay) has the exact rule.

<Screenshot src="/img/vscode-extension/marketplace/341-first-green.png" alt="First green replay card in the Keploy sidebar showing Replay passed with no live services reached, Run these on every push, and Continue to Keploy" />

A red replay, or a call with no recording? See [Replay results](/universal-mocker/vscode/replay/).

### Run it from the Testing view

VS Code's **Testing** view has a **Keploy (mocked)** section, with one row for your recording. Run **Test: Run All Tests**, or select the row's run button, and the row turns green or red. A **Keploy: Replay** from the Command Palette or the sidebar shows its result on the row too.

### Stage and commit

1. Expand **Setup steps** in the sidebar and select **keploy.yml, keploy.lock and the test edits staged**, or run **Keploy: Stage keploy.yml, keploy.lock and the test edits**. A list opens, titled **Stage for commit**:

   | File                                        | Picked? | Why                                       |
   | ------------------------------------------- | ------- | ----------------------------------------- |
   | `keploy.yml` and `keploy.lock`              | Yes     | Keploy's project files                    |
   | Files that changed after your agent started | Yes     | Your test edits, such as the hook         |
   | Keploy's skill for the project              | No      | Pick it to share the setup with your team |
   | `.gitignore` and older changes              | No      | Yours to decide                           |

2. Select **OK**. Source Control opens with the files staged, and a commit message filled in if the box was empty.
3. Review the changes, then commit. The extension **never commits for you**, and never changes `.gitignore`.

The checklist reads Git directly. The step is done once `keploy.yml` and `keploy.lock` are committed or staged, also in a project that was set up before you opened it. It opens again when either file is new, changed, or has unsaved edits in the editor.

What you're committing:

- **`keploy.yml`**: your test command and your Keploy app's ID.
- **`keploy.lock`**: which recording each test replays. The recordings themselves are in Keploy Cloud, so the repository stays small.

A teammate who clones the repository signs in and replays. More in [keploy.yml and keploy.lock](/universal-mocker/guides/keploy-yml-and-lock/).

### Replay in CI

Select **Run these on every push** on the **First green replay** card, or run **Keploy: Wire CI** to write the workflow file, then use **Copy the key command** or **Open the CI key page** from the notification to create and add the `KEPLOY_API_KEY` secret and invite your teammates.

[Wire CI in detail](/universal-mocker/vscode/wire-ci/)

</TestSuite>

<RunningApp>

### Record your app

1. Select **No tests to record? Record your running app** in the checklist. Or run **Keploy: Record my running app**.
2. Enter the command that starts your app, such as `node server.js` or `./app`.
3. The extension runs `keploy record -c "<command>"` in a terminal of its own.
4. Send your app the requests you want as tests, with `curl`, Postman or your frontend.
5. Press **Ctrl+C** in the terminal.

The recording goes to `keploy/test-set-<n>`. The terminal stays open with Keploy's exit code until you press Enter.

| Platform    | What to know                                                                                                                                                                                                           |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **macOS**   | Give the command that runs your app itself, such as its built binary or `node server.js`, not a launcher such as `npm start` or a wrapper script. For a Go app, build it first (`go build -o app .`) and give `./app`. |
| **Linux**   | Keploy needs root to capture your app's traffic, so the CLI asks for your `sudo` password in that terminal.                                                                                                            |
| **Windows** | No admin rights needed. See [Windows](/universal-mocker/vscode/windows/).                                                                                                                                              |

### Replay the recording as tests

Run **Keploy: Replay my app's recording as tests**. It runs `keploy test -c "<command>"` on every `keploy/test-set-<n>` folder: Keploy starts your app again, sends the recorded requests, and compares the responses. Your app's dependency calls are answered from the mocks.

On macOS, the check `keploy record` usually runs when it stops is skipped, so run this replay yourself after each record.

### Commit

Commit `keploy.yml` and the `keploy/` folder with your code, so your teammates and CI replay the same tests. See [Commit](/server/install/#commit) in the CLI quickstart for the exact files.

</RunningApp>

</Steps>

## Everyday Safety-Net Home {#the-everyday-view}

Once you select **Continue to Keploy** after your first green replay (or once optional setup steps are completed or skipped), the sidebar switches from **Keploy: Set Up** to **Keploy**, your everyday Safety-Net Home.

<Screenshot src="/img/vscode-extension/marketplace/341-home-safe-to-push.png" alt="Keploy Safety-Net Home showing Safe to push, Replay now, Record again, Replay automatically when I save, test sets, and Open dashboard" />

| Control                              | What it does                                                                                                                                                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Health card**                      | Shows **Safe to push** when green (with pass counts when reported and elapsed time), or **Attention needed** with **See what broke** and **Fix with my agent** when a replay fails.                             |
| **Replay now**                       | Replays your suite with dependencies off. If a replay fails, Home stays active and flips red (no bounce back to onboarding); when a later replay passes, any earlier failure notification closes automatically. |
| **Record again**                     | Runs your tests against the real dependencies to refresh your recording.                                                                                                                                        |
| **Replay automatically when I save** | Opt-in toggle (per workspace, debounced). Cancels stale save-triggered replays on newer edits and never interrupts an active recording.                                                                         |
| **Changed since last green replay**  | Lists files modified in Git since your last green replay so you can see what caused a break.                                                                                                                    |
| **Test sets**                        | Shows each test set and its latest status (`isolated` or `failed`).                                                                                                                                             |
| **Open dashboard**                   | Opens the **Keploy Dashboard** editor panel with 7-day replay KPIs, a last-20 replays chart, and offline code coverage when reported by the CLI.                                                                |
| **Setup steps**                      | Stays collapsed below Home. Expand it any time to finish or undo optional steps (Stage, Wire CI, Invite teammates).                                                                                             |

<Screenshot src="/img/vscode-extension/marketplace/341-home-broken.png" alt="Keploy Safety-Net Home after a breaking change showing Attention needed, Replay failed, changed files since last green replay, and the red status bar" />

**Keploy: Refresh status** reads status again and answers in one line, such as `Checked just now: 47 tests recorded, replay green.`

## Failure view and Dashboard

- **Failure view.** Select **See what broke** in Home or click `✕ Keploy` in the status bar to open the dedicated Failure editor panel beside your code. It shows changed dependency calls or side-by-side response diffs, forgiven noise headers, set-level startup faults, and direct actions: **Fix with my agent** / **Copy a fix prompt**, **Update test and replay** (or **The new behavior is right: record again**), and **Ignore this field from now on** (on API-test reports).

  <Screenshot src="/img/vscode-extension/marketplace/341-failure-view.png" alt="Keploy Failure view editor panel beside price.test.js showing Dependency call changed and recovery actions" />

- **Dashboard.** Select **Open dashboard** in Home or run **Keploy: Open dashboard** to view 7-day replay KPIs, a last-20 replays chart with keyboard focus and an accessible table, offline code coverage (CLI 3.10.0+), and a Dependency Map when call counts by kind are present.

  <Screenshot src="/img/vscode-extension/marketplace/341-dashboard.png" alt="Keploy Dashboard editor panel showing 7-day replay KPIs and the replay history bar chart" />

## What you see in VS Code

- **The Keploy sidebar:** a five-step onboarding journey (**Install**, **Sign in**, **Project**, **Record**, **Replay**) that transitions to the [Safety-Net Home](#the-everyday-view) after setup, with **Setup steps** always accessible below.
- **The Failure view and Dashboard:** dedicated editor panels for inspecting breaks and tracking replay history.
- **The Testing view**, "Keploy (mocked)": each recording set, and every test the CLI names as red, not judged, stale or filtered, with the CLI's reason. A recording in Keploy Cloud is one row, with its failed and skipped test names under it.
- **The status bar:** always-visible health indicator (`✓ Keploy`, `✕ Keploy`, with pass counts when reported, or `Keploy · setting up N/5` during onboarding).
- **A guided tour:** run **Welcome: Open Walkthrough** from the Command Palette and choose **Get started with Keploy**.

## More

- [Commands and settings](/universal-mocker/vscode/commands-and-settings/): every command, both settings, what goes out, and telemetry.
- [Troubleshooting](/universal-mocker/vscode/troubleshooting/): each message the extension shows, and what to do.
- [Record and replay](/server/install/): the running-app flow from a terminal.
