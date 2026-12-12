---
id: commands-and-settings
title: "VS Code extension: commands and settings"
sidebar_label: Commands and settings
pagination_label: VS Code commands and settings
description: "Every command and setting of the Keploy VS Code extension, the CLI it installs, the folder it works in, what goes out on a replay, and its telemetry."
keywords:
  - keploy vs code commands
  - keploy.cli.version
  - keploy telemetry
---

## Commands

Run them from the Command Palette. Each starts with **Keploy:**.

| Command                                              | What it does                                                                                                                                                                        |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Set up Keploy with my coding agent**               | Makes sure the CLI is installed, signs you in if you aren't, then hands the setup to your agent.                                                                                    |
| **Sign in**                                          | Signs the CLI in to your Keploy account in your browser.                                                                                                                            |
| **Sign in to a self-hosted Keploy**                  | Signs in to a self-hosted Keploy with its k8s-proxy URL and an API key.                                                                                                             |
| **Hand the setup to my agent**                       | Installs Keploy's skill for this project and hands the setup task to the workspace's agent.                                                                                         |
| **Hand the setup to another agent**                  | The same, letting you choose a different agent and remembering it.                                                                                                                  |
| **Record**                                           | Runs `keploy mock record --lock keploy.lock` with `KEPLOY_PROVEN=1`, on a work branch. A project recorded only without `KEPLOY_PROVEN=1` runs `keploy mock record --local` instead. |
| **Replay**                                           | Runs `keploy mock replay`.                                                                                                                                                          |
| **See what broke**                                   | Opens the Failure view editor panel beside your code with dependency call changes, side-by-side diffs, and recovery actions.                                                        |
| **Open dashboard**                                   | Opens the Keploy Dashboard editor panel with 7-day replay KPIs, a last-20 replays chart, and offline code coverage when reported.                                                   |
| **Toggle replay automatically on save**              | Turns opt-in Replay on Save on or off for the current workspace (debounced, cancels stale runs, never interrupts recording).                                                        |
| **See tests and failures**                           | Opens the Testing view at `Keploy (mocked)`, to look at recorded, failed and skipped tests.                                                                                         |
| **Fix failing or skipped tests with my agent**       | Hands the failing or skipped tests, or the last replay's failure, to your coding agent to diagnose and fix.                                                                         |
| **Refresh status**                                   | Reads the CLI's status again and shows one line on what it found, or why it couldn't.                                                                                               |
| **Stage keploy.yml, keploy.lock and the test edits** | Stages the setup's files in Source Control for you to review and commit.                                                                                                            |
| **Wire CI**                                          | Writes `.github/workflows/keploy.yml` for Go or Node on GitHub Actions; for every other project or CI, offers the `keploy mock ci` recipe.                                          |
| **Invite teammates**                                 | Opens the Keploy app's Add User page.                                                                                                                                               |
| **Skip optional setup step**                         | Hides an optional setup step (Stage, Wire CI, or Invite teammates) in this workspace; undo anytime with **Restore skipped setup step** or **Show skipped setup steps**.             |
| **Record my running app**                            | Asks for the command that starts your app and runs `keploy record -c "<command>"`.                                                                                                  |
| **Replay my app's recording as tests**               | Runs `keploy test -c "<command>"` on the project's `keploy/test-set-<n>` sets.                                                                                                      |
| **Install or update the CLI**                        | Installs the CLI, or updates it when it needs updating.                                                                                                                             |
| **Update Keploy extension**                          | Installs or reloads a newer Keploy extension version when available or staged.                                                                                                      |
| **Choose the project folder**                        | Picks which folder the extension works in.                                                                                                                                          |
| **Show log**                                         | Opens the extension's log.                                                                                                                                                          |

## Settings

| Setting                    | Default | What it does                                                                                                                                    |
| -------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `keploy.cli.version`       | empty   | Pins the CLI to an exact version, such as `3.13.0`. Empty follows the current release, never below the oldest version the extension works with. |
| `keploy.telemetry.enabled` | `true`  | Sends the extension's product-analytics events. A workspace's settings can turn this off, never on.                                             |

## The Keploy CLI

The extension downloads the CLI by itself and keeps it up to date.

- **Location:** `~/.keploy/bin/keploy`, or on Windows `%LOCALAPPDATA%\.keploy\bin\keploy.exe`. It's the folder Keploy's own install script uses, so a CLI you installed yourself there is the one the extension runs.
- **Size:** one file of 300 to 400 MB, depending on your platform.
- **Checked:** the extension checks the file against the SHA-256 checksum Keploy publishes before it installs it.
- **No admin rights:** installing needs no root, `sudo` or administrator, and changes nothing else on your machine.
- **Your terminals:** the extension adds that folder to the end of `PATH` in VS Code's terminals, so your agent finds `keploy` there. A `keploy` earlier on your `PATH`, such as one in `/usr/local/bin`, still wins in a terminal; the extension's own runs always use the one in your home folder.
- **Updates:** the extension keeps a CLI it installed at the current release. A CLI you installed yourself is left alone, unless it's older than the oldest version the extension works with (3.8.129; on Windows, 3.13.0 from extension 3.5.1; on Intel Macs, 3.9.23).
- **Pin a version:** set `keploy.cli.version` to an exact release, such as `3.13.0`. A version below the oldest one the extension works with is refused. Leave it empty to follow the current release.
- **Slow or blocked network:** a dropped connection is retried, continuing where it stopped. A cancelled or dropped download keeps its bytes for 24 hours, so trying again resumes it. If `keploy.io` is blocked by a proxy or firewall, the extension falls back to Keploy's release mirror by itself.

## The folder Keploy works in

The extension works in the folder whose `keploy.yml` has a `mock` section, also below the workspace's folder (say `tests/e2e`). The checklist names it. With several, Keploy asks which one and remembers it; **Keploy: Choose the project folder** changes it.

## Untrusted workspaces

In a workspace you haven't trusted, the Keploy view opens and explains itself, but recording, replaying and sign-in stay off until you trust the folder: Keploy runs your project's own test command, which is code execution. In an untrusted workspace with more than one project folder, **Keploy: Record** and **Keploy: Replay** refuse for workspace trust before asking which folder to use.

## What goes out

On a replay, none of your dependencies are contacted: recorded calls are answered from the recording, and a call that wasn't recorded is refused instead of sent, so a test that needs it fails. What does go out:

- **DNS.** A DNS lookup the recording doesn't have is answered by Keploy, not sent to your resolver, unless `test.allowEgress` lists `dns`.
- **Keploy Cloud.** Signed in, each recording is uploaded to Keploy Cloud, with any credentials it captured, and downloaded before a replay. To keep credentials off Keploy's servers, record against test credentials.
- **Telemetry**, as below.

## Telemetry

The extension sends product-analytics events: which setup steps you reach, how Wire CI goes, and where a step fails.

- **What they carry:** VS Code's machine ID, and values as the extension saw them, including file paths, hostnames, IP addresses, repository names, email addresses and the text of an error.
- **What they never carry:** source code or file contents. API keys, tokens, passwords and `Authorization` values are redacted before an event leaves your machine.
- **Where they go:** `telemetry.keploy.io`, keyed by the machine ID. While you're signed in, the same event also goes to `api.keploy.io` with your session. While telemetry is on and a setup flow is active (a day from Set up or the sign-in that started it), the extension sets `KEPLOY_SESSION` in integrated terminals and on the `keploy` commands in the task handed to your coding agent so CLI runs (from CLI 3.9.5) join the flow.

**To turn it off,** set `keploy.telemetry.enabled` to `false`, or set VS Code's `telemetry.telemetryLevel` to `off`. Either one stops the extension's own events, sets `KEPLOY_DISABLETELE=true` (and no `KEPLOY_SESSION`) on every Keploy CLI the extension starts, on every new integrated terminal (including an agent's terminal), and on every `keploy` command in the task handed to your coding agent.

Keploy's server still records activity through your signed-in account (sign-ins, uploaded recordings and replays, CI runs) as part of the service.
