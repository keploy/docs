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
done={<>The replay ends with <code>VERDICT passed</code> and the Set up checklist ticks <strong>Replay green</strong>, with your dependencies switched off.</>}
/>

</TestSuite>

<RunningApp>

<QuickstartSummary
needs={<>VS Code 1.125 or later, a free Keploy account, and an app you can start with one command. Platform details are under <a href="#requirements">Requirements</a>.</>}
done={<><strong>Keploy: Replay my app's recording as tests</strong> replays every recorded request and its tests pass.</>}
/>

</RunningApp>

## Requirements {#requirements}

| Requirement    | Details                                                                                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Editor         | VS Code 1.125 or later.                                                                                                                                                                                                                    |
| Coding agent   | Claude Code (its VS Code extension or the `claude` CLI) or GitHub Copilot in VS Code, or Cursor's agent in Cursor.                                                                                                                         |
| Keploy account | A free account. You sign in from the extension.                                                                                                                                                                                            |
| Linux          | x86-64 or arm64, with Linux kernel 5.10 or later.                                                                                                                                                                                          |
| macOS          | macOS 13 (Ventura) or later, on Apple silicon, or on an Intel Mac from Keploy CLI 3.9.23.                                                                                                                                                  |
| Windows        | Windows 10 or 11 on an x64 PC, with extension 3.1.9 or later (current 3.3.0) and Keploy CLI 3.9.26 or later, which the extension installs. Windows on Arm isn't supported yet. See [Run it on Windows](/universal-mocker/vscode/windows/). |
| Project        | A Git repository with tests that call a database or an API.                                                                                                                                                                                |
| Disk           | 300 to 400 MB in your home folder for the CLI, depending on your platform.                                                                                                                                                                 |

:::tip On Windows with an extension older than 3.1.9?

If you see **"Windows support is coming soon"**, **"comes in the next release"**, or **"Keploy runs on Windows from Keploy CLI 3.9.19 … keploy.io could not be reached"**, your extension is older than 3.1.9. Open **Extensions** (`Ctrl+Shift+X`), select **Keploy**, select **Update** (or **Restart Extensions**), then run **Developer: Reload Window** from the Command Palette. More in [Run it on Windows](/universal-mocker/vscode/windows/#troubleshooting).

:::

## Set it up

<Steps>

### Install the extension

1. In VS Code, open the **Extensions** view and search for **Keploy**.
2. Select **Install** on **Keploy: API Testing, Mocks & Service Virtualization** (ID `keploy.keployio`).
3. Select the **Keploy** icon in the Activity Bar. The **Set up** checklist opens.

Or install it from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=keploy.keployio), or from a terminal:

```bash
code --install-extension keploy.keployio
```

**The CLI downloads by itself.** A notification shows the progress, and the checklist ticks **Keploy CLI installed** when it ends. It needs no admin rights. If you cancelled it, run **Keploy: Install or update the CLI**. A cancelled or dropped download keeps its bytes for 24 hours, so trying again resumes where it stopped.

<Screenshot src="/img/universal-mocker/vscode/31-install.webp" alt="VS Code downloading the Keploy CLI, with its progress notification" />

Where the CLI goes, and how to update or pin it: [The Keploy CLI](/universal-mocker/vscode/commands-and-settings/#the-keploy-cli).

### Sign in

Every other command asks you to sign in first. On a fresh install, VS Code shows a one-time **Sign in** prompt as soon as the CLI is ready.

1. Select **Sign in** on that prompt. Or select **Sign in to Keploy (free account)** in the checklist, or run **Keploy: Sign in**.
2. VS Code asks **Do you want Code to open the external website?** Select **Open**. Keploy's sign-in page opens in your browser.
3. Sign in, then select **Connect**. Your browser hands the sign-in back to VS Code, with no code to copy. Your browser may ask before it opens the editor.

VS Code shows **Signed in as _your email_**, with a **Not you?** button, and the checklist ticks **Signed in to Keploy**.

<Screenshot src="/img/universal-mocker/vscode/31-signed-in.webp" alt="The Set up checklist with Keploy CLI installed and Signed in to Keploy ticked" />

This flow needs desktop VS Code (WSL, Remote-SSH, Dev Containers and Tunnels included) and Keploy CLI 3.9.26 or later.

- **The browser doesn't return.** Select **Keploy: Sign in** in the status bar to open the browser again or copy the link. After a minute, it also offers **Use a code instead**.
- **The link expires.** It lasts 15 minutes at most. VS Code then shows **The sign-in link expired.** with **Sign in again**.

**Signing in with a code.** In a web editor, in a local Linux session with no `x-scheme-handler` for the editor, or with a CLI pinned below 3.9.26, VS Code uses a code instead:

1. VS Code asks to open `https://app.keploy.io/activate`. Select **Open**.
2. A **Keploy sign-in** notification shows a code (`XXXX-XXXX`) and waits.

   <Screenshot src="/img/universal-mocker/vscode/31-sign-in.webp" alt="The Keploy sign-in notification in VS Code, showing the code to enter at app.keploy.io/activate" />

3. In your browser, sign in, type the code, and approve. Approve only a sign-in you started yourself.

VS Code says **Keploy: you are signed in.** and the checklist ticks **Signed in to Keploy**.

- **One session for everything.** The CLI stores the session, so the extension, your terminal and your agent share it. A `keploy login` in a terminal signs the extension in too.
- **Self-hosted Keploy.** Run **Keploy: Sign in to a self-hosted Keploy**. It asks for your server's URL (its k8s-proxy) and an API key from its Keploy Console.

<TestSuite>

### Hand the setup to your agent

Select **Set up project with your agent**. When the setup is done, the row ticks as **Project set up by your agent**. Your agent sets your test command in `keploy.yml`, adds the test-side hook, records, and replays until green.

<Screenshot src="/img/universal-mocker/vscode/31-hand-off.webp" alt="The setup task already written in the coding agent's chat, ready to send" />

<Screenshot src="/img/universal-mocker/vscode/31-keploy-yml.webp" alt="The keploy.yml the agent wrote, with mock.command set to the project's test command" />

[Set up with your agent in detail](/universal-mocker/vscode/set-up-with-agent/)

### Record your tests

Your agent records once during the setup. Record again yourself whenever you add or change a test.

1. Start your dependencies, such as the database and the API your tests call.
2. Run **Keploy: Record**, or select **Tests recorded** in the checklist.
3. On `main` or `master`, the extension offers a work branch. Select **Create keploy/_name_ and record**. Keploy never records on the default branch, so CI replays only what was reviewed.

   <Screenshot src="/img/universal-mocker/vscode/31-work-branch.webp" alt="The extension offering to create a keploy work branch before it records" />

4. The extension runs `KEPLOY_PROVEN=1 keploy mock record --lock keploy.lock` in a terminal. It sets `KEPLOY_PROVEN=1` for you: the `--lock` flag exists only with it, so typing the command without that variable fails. On Windows, the first record asks you to trust Keploy MITM CA: select **Yes**. See [Windows](/universal-mocker/vscode/windows/#trust-keploys-certificate). When the record ends, the checklist says **Recorded: _n_ tests in Keploy Cloud**.

   One case differs. If the project's only recordings were made without `KEPLOY_PROVEN=1` (for example, with `keploy mock record` typed in a terminal), the extension stays on that path: it runs `keploy mock record --local`, with no `--lock` and no `KEPLOY_PROVEN=1`. Those recordings stay on your machine, and they carry no per-test results.

   <Screenshot src="/img/universal-mocker/vscode/31-recorded.webp" alt="The Set up checklist after a record, showing the tests recorded in Keploy Cloud" />

The terminal ends with lines like these:

```text
keploy: commit keploy.lock with your change
keploy: keploy.lock is not listed in Keploy Cloud: the pin of app <app id> is off, ...
keploy: committed keploy/docs-vscode-orders and its skip lines (pinned in keploy.lock): 2 replayable, 0 quarantined
```

- **The first line** asks you to commit `keploy.lock`. [Stage and commit](#stage-and-commit) does that.
- **The second line** shows while the app's recording pin is off. See [Turn on the app's recording pin](/universal-mocker/guides/keploy-yml-and-lock/#turn-on-the-apps-recording-pin).
- **The last line** says how many tests replay from the recording, and how many were set aside.

The recording itself goes to Keploy Cloud. `keploy.lock`, in your repository, pins each test to it.

### Replay with the dependencies off

1. Stop your dependencies.
2. Run **Keploy: Replay**, or select **Replay green** in the checklist.

The replay runs `keploy mock replay` and answers every call from the recording. `VERDICT  passed` ticks **Replay green**. A green replay in your agent's terminal ticks it too, so after the setup the tick is often already there. [Replay results](/universal-mocker/vscode/replay/#a-green-replay) has the exact rule.

<Screenshot src="/img/universal-mocker/vscode/31-replay.webp" alt="The replay terminal: 2 of 2 tests passed, and VERDICT passed, with the service switched off" />

<Screenshot src="/img/universal-mocker/vscode/31-replay-green.webp" alt="The Set up checklist with Replay green ticked" />

A red replay, or a call with no recording? See [Replay results](/universal-mocker/vscode/replay/).

### Run it from the Testing view

VS Code's **Testing** view has a **Keploy (mocked)** section, with one row for your recording. Run **Test: Run All Tests**, or select the row's run button, and the row turns green or red. A **Keploy: Replay** from the Command Palette or the sidebar shows its result on the row too.

<Screenshot src="/img/universal-mocker/vscode/31-testing-view.webp" alt="The Testing view with the row Keploy Cloud: 2 tests, ready to replay" />

### Stage and commit

1. Select **keploy.yml, keploy.lock and the test edits staged** in the checklist, or run **Keploy: Stage keploy.yml, keploy.lock and the test edits**. A list opens, titled **Stage for commit**:

   | File                                        | Picked? | Why                                       |
   | ------------------------------------------- | ------- | ----------------------------------------- |
   | `keploy.yml` and `keploy.lock`              | Yes     | Keploy's project files                    |
   | Files that changed after your agent started | Yes     | Your test edits, such as the hook         |
   | Keploy's skill for the project              | No      | Pick it to share the setup with your team |
   | `.gitignore` and older changes              | No      | Yours to decide                           |

   <Screenshot src="/img/universal-mocker/vscode/31-stage-picker.webp" alt="The Stage for commit picker with keploy.yml, keploy.lock and the test edits ticked" />

2. Select **OK**. Source Control opens with the files staged, and a commit message filled in if the box was empty.

   <Screenshot src="/img/universal-mocker/vscode/31-staged.webp" alt="Source Control with keploy.yml, keploy.lock and the test edits staged" />

3. Review the changes, then commit. The extension **never commits for you**, and never changes `.gitignore`.

The checklist reads Git directly. The step is done once `keploy.yml` and `keploy.lock` are committed or staged, also in a project that was set up before you opened it. It opens again when either file is new, changed, or has unsaved edits in the editor.

What you're committing:

- **`keploy.yml`**: your test command and your Keploy app's ID.
- **`keploy.lock`**: which recording each test replays. The recordings themselves are in Keploy Cloud, so the repository stays small.

A teammate who clones the repository signs in and replays. More in [keploy.yml and keploy.lock](/universal-mocker/guides/keploy-yml-and-lock/).

### Replay in CI

Run **Keploy: Wire CI** to write the workflow file, then use **Copy the key command** or **Open the CI key page** from the notification to create and add the `KEPLOY_API_KEY` secret and invite your teammates.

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
| **Windows** | No admin rights needed. See [Windows](/universal-mocker/vscode/windows/) for the one-time certificate prompt.                                                                                                          |

### Replay the recording as tests

Run **Keploy: Replay my app's recording as tests**. It runs `keploy test -c "<command>"` on every `keploy/test-set-<n>` folder: Keploy starts your app again, sends the recorded requests, and compares the responses. Your app's dependency calls are answered from the mocks.

On macOS, the check `keploy record` usually runs when it stops is skipped, so run this replay yourself after each record.

### Commit

Commit `keploy.yml` and the `keploy/` folder with your code, so your teammates and CI replay the same tests. See [Commit](/server/install/#commit) in the CLI quickstart for the exact files.

</RunningApp>

</Steps>

## The everyday view

Once setup is done, the sidebar switches from **Set up** to your everyday actions. That happens when the required steps are done, and each optional step (**keploy.yml, keploy.lock and the test edits staged**, **CI replays keploy.lock** and **Teammates invited**) is done or skipped.

| Action                     | What it does                                                                                                                                                                                                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Replay my tests**        | Shows how many tests are green and when they last ran, and replays them with your dependencies off. Nothing goes out except the download of recordings from Keploy Cloud. If a replay fails, the row shows `Failed` with the green count and the reason, and the sidebar doesn't go back to the setup steps. |
| **Record again**           | Runs your tests against the real dependencies to refresh `keploy.lock`.                                                                                                                                                                                                                                      |
| **See tests and failures** | Opens the Testing view at `Keploy (mocked)`. Under **Keploy Cloud**, it lists the failed test names of replays started in VS Code, and the skipped test names from `keploy.lock` (with CLI 3.9.17 or later).                                                                                                 |
| **Fix with my agent**      | Appears when tests are failing or skipped, or when the last replay failed. It hands those test names, or the last replay's failure summary, to your coding agent.                                                                                                                                            |
| **Setup complete**         | Stays collapsed below the actions. Expand it any time to see the setup checklist or undo a skipped optional step.                                                                                                                                                                                            |

**Keploy: Refresh status** reads the status again and answers in one line, such as `Checked just now: 47 tests recorded, replay green.`

## What you see in VS Code

- **The Set up checklist**, in the Keploy sidebar. A step that isn't done runs the command that moves it on. After setup, the sidebar shows [the everyday view](#the-everyday-view).
- **The Testing view**, "Keploy (mocked)": each recording set, and every test the CLI names as red, not judged, stale or set aside, with the CLI's reason. A recording in Keploy Cloud is one row, with its failed and skipped test names under it.
- **The status bar**: a count of the tests Keploy kept.
- **A guided tour**: run **Welcome: Open Walkthrough** from the Command Palette and choose **Get started with Keploy**.

<Screenshot src="/img/universal-mocker/vscode/31-checklist-done.webp" alt="The Set up checklist with every step done" />

## More

- [Commands and settings](/universal-mocker/vscode/commands-and-settings/): every command, both settings, what goes out, and telemetry.
- [Troubleshooting](/universal-mocker/vscode/troubleshooting/): each message the extension shows, and what to do.
- [Record and replay](/server/install/): the running-app flow from a terminal.
