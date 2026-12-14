---
id: set-up-with-agent
title: Set up with your coding agent
sidebar_label: Set up with your agent
description: "Hand the Keploy setup to Claude Code, GitHub Copilot or Cursor from VS Code: what the agent does, where the skill goes, how the agent is picked, and how to set it up yourself."
keywords:
  - keploy coding agent
  - claude code keploy
  - github copilot keploy
  - keploy skill
---

Keploy needs two things from your project: the command that runs your tests, and in some frameworks a small hook that tells it where each test starts and ends. Your coding agent sets up both, then records and replays until the tests pass.

## Hand it off

1. On the **Project** onboarding card (which shows your detected language, test framework, and test command), select **Set up with \<agent\>** (or **Set up Keploy with my agent**). Or expand **Setup steps** and select **Set up project with your agent**, or run **Keploy: Set up Keploy with my coding agent**.

   If VS Code asks whether you trust the folder, trust it: Keploy runs your project's own test command, so it needs a trusted workspace.

2. The extension installs Keploy's skill for this project (`keploy skill install mock --agent <agent> --project`), then opens your agent with the setup task already written.

   <Screenshot src="/img/universal-mocker/vscode/31-hand-off.webp" alt="The setup task already written in the coding agent's chat, ready to send" />

3. Send the task, and let your agent work. Once `keploy.yml` has `mock.command`, the onboarding journey advances to **Record**. (To configure `mock.command` manually instead, edit `keploy.yml` directly or choose **Set mock.command** when running **Record**.)

## What the agent does

It follows each step the CLI prints, starting with `KEPLOY_PROVEN=1 keploy mock status --json`:

1. **Sets `mock.command`** in `keploy.yml` to the command CI runs your tests with.

   <Screenshot src="/img/universal-mocker/vscode/31-keploy-yml.webp" alt="The keploy.yml the agent wrote, with mock.command set to the project's test command" />

2. **Adds the test-side hook** the skill names for your framework: go-sdk's `keploytest` for Go, `@keploy/playwright` for Playwright, and the calls the skill shows for others.
3. **Records** your tests, with your dependencies running: `KEPLOY_PROVEN=1 keploy mock record --lock keploy.lock`.
4. **Replays** until green: `KEPLOY_PROVEN=1 keploy mock replay --lock keploy.lock`.

On `main` or `master`, the agent first switches to a work branch named `keploy/<your folder's name>`. It asks you before any step that needs your sign-in, or that changes more than `keploy.yml`, `keploy.lock` and your test files. Every `keploy mock` command prints its next step, so the agent never has to guess.

## Which agent gets the task

| Agent                  | Where the skill goes   | Where the task goes                                                                                                                                                                                                                                   |
| ---------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code (chat)     | `.claude/skills`       | A new Claude Code conversation                                                                                                                                                                                                                        |
| Claude Code (terminal) | `.claude/skills`       | An integrated terminal in your project (bash, zsh, fish, or PowerShell), running `claude` with the task as its first message; if `claude`'s path can't be safely passed to your shell, no terminal opens and Keploy copies the task to your clipboard |
| GitHub Copilot         | `.github/instructions` | The chat, in agent mode                                                                                                                                                                                                                               |
| Cursor's agent         | `.cursor/rules`        | Your clipboard: paste it into the agent chat                                                                                                                                                                                                          |

- **Claude Code is used when it's installed**, as its VS Code extension or as the `claude` CLI. With both, Keploy asks once which one, and remembers it for the workspace.
- **Never silently handed to Copilot.** A Claude Code user is never silently handed off to GitHub Copilot or another agent. With no Claude Code installed, Keploy asks once per workspace which agent gets the setup. If a workspace remembered Claude Code and neither its extension nor the `claude` CLI is present anymore, Keploy copies the task to your clipboard and tells you rather than switching agents.
- **To change the choice**, run **Keploy: Hand the setup to another agent**. **Keploy: Hand the setup to my agent** hands the task over again to the remembered one.

## Set it up yourself

No agent? Do the two things by hand.

1. Save a `keploy.yml` in your project's folder with your test command:

   ```yaml
   mock:
     command: go test -p 1 -count=1 -json ./...
   ```

2. Add the hook your framework needs. In Go, add the SDK and make `defer keploytest.T(t)()` the first line of each test:

   ```bash
   go get github.com/keploy/go-sdk/v3@v3.1.3
   ```

   ```go
   func TestTotalInUSD(t *testing.T) {
   	defer keploytest.T(t)()
   	// ...the rest of the test is unchanged
   }
   ```

   Outside Keploy the line does nothing, so `go test` works as before. The [Go quickstart](/universal-mocker/quickstarts/go/#step-6-check-each-test-on-its-own) shows it on a sample package.

Then [record](/universal-mocker/vscode/#record-your-tests).

## Where your tests can run

The extension sets Keploy up for tests that run **directly** on Linux, macOS (Apple silicon, or Intel from Keploy CLI 3.9.23) or Windows.

Docker and Podman test commands aren't supported in this version of the extension. The CLI requires `KEPLOY_PROVEN=1` for `--lock`, and refuses `KEPLOY_PROVEN=1` for container commands, so Record, Replay, the agent setup and Wire CI all refuse them. Set `mock.command` to the command that runs your tests on the host.

## Troubleshooting

- **"Keploy: _agent_ did not open. The setup task is on your clipboard."** Paste it into your agent's chat.
- **"Keploy: could not install the skill for _agent_".** The rest of the message gives the CLI's reason. Fix what it names, then run **Keploy: Hand the setup to my agent** again.
- **"Docker and Podman test commands aren't supported in this version of the extension"**, or in a terminal, "runs the test command natively in this release". `mock.command` is a `docker` or `podman` command. Set it to the command that runs your tests on the host.
- **On macOS, your tests run through `mvn` or `gradle`.** Java builds run through Maven or Gradle aren't supported on macOS in this release, because macOS strips Keploy's network hook from those launcher scripts. Use Linux for them.

Next: [Record](/universal-mocker/vscode/#record-your-tests).
