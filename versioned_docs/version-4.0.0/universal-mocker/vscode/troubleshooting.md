---
id: troubleshooting
title: "VS Code extension: troubleshooting"
sidebar_label: Troubleshooting
pagination_label: VS Code troubleshooting
description: "Each message the Keploy VS Code extension shows, what it means, and what to do."
keywords:
  - keploy vs code troubleshooting
  - keploy extension errors
---

Start with the log: **Keploy: Show log** opens it. It names the CLI version on disk, the version it's updating to, and why.

## Install and update

| Message                                                    | What it means                                                             | What to do                                                                                                                                                                                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The CLI download fails or never finishes.                  | The download couldn't reach Keploy's servers, or ran out of retries.      | Run **Keploy: Install or update the CLI** again. A cancelled or dropped download keeps its bytes for 24 hours, so it resumes where it stopped. A proxy or firewall must allow `keploy.io` and the CDN it redirects to. |
| **keploy.cli.version pins** _version_**, below** _version_ | The pinned version is older than the oldest CLI the extension works with. | Pin the version the message names or a later one, or clear the setting.                                                                                                                                                |
| The extension says it has no build for your machine.       | Your OS or processor isn't supported.                                     | See the [requirements](/universal-mocker/vscode/#requirements).                                                                                                                                                        |
| On Linux, the CLI doesn't run at all.                      | The CLI needs glibc 2.34 or later.                                        | Check with `ldd --version`.                                                                                                                                                                                            |

## Sign in

| Message                                                           | What it means                                                     | What to do                                                                                                                              |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Keploy: the sign-in could not start.**                          | The CLI couldn't start the sign-in. The message gives its reason. | Check your connection to `app.keploy.io` and `api.keploy.io`, then run **Keploy: Sign in** again.                                       |
| **Keploy: the sign-in was not approved in your browser in time.** | The sign-in wasn't approved before it expired.                    | Select **Try again** to start again.                                                                                                    |
| **The sign-in link expired.**                                     | The sign-in link lasts 15 minutes at most.                        | Select **Sign in again**.                                                                                                               |
| After **Connect**, the browser doesn't return to VS Code.         | The browser couldn't hand the sign-in back to the editor.         | Select **Keploy: Sign in** in the status bar to open the browser again or copy the link. After a minute, select **Use a code instead**. |
| **Keploy: the sign-in did not finish.**                           | The sign-in stopped before it completed.                          | Select **Try again**.                                                                                                                   |

## Setup, record and replay

| Message                                                                                                                                                        | What it means                                                                                                | What to do                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| **Keploy: could not install the skill for** _agent_                                                                                                            | `keploy skill install` failed. The message gives the CLI's reason.                                           | Fix what it names, then run **Keploy: Hand the setup to my agent** again. |
| **Keploy:** _agent_ **did not open. The setup task is on your clipboard.**                                                                                     | The agent's chat couldn't be opened.                                                                         | Paste the task into your agent.                                           |
| **Docker and Podman test commands aren't supported in this version of the extension** (or, in a terminal, _"runs the test command natively in this release"_). | `mock.command` is a `docker` or `podman` command. Record, Replay, the agent setup and Wire CI all refuse it. | Set `mock.command` to the command that runs your tests on the host.       |
| **Keploy is still finding this project's app in Keploy before the record…**                                                                                    | The first record creates the app in your account.                                                            | Wait, or select **Cancel** and check your connection.                     |
| On Linux, the record's terminal asks for a password.                                                                                                           | Keploy captures calls with eBPF, which needs root, so the CLI asks through `sudo`.                           | Answer in the run's terminal.                                             |
| **A Keploy record is already running**                                                                                                                         | A record you started is still active in its terminal.                                                        | Wait for it to end, then start the new one.                               |
| **A Keploy replay is already running**                                                                                                                         | A replay you started is still active in its terminal.                                                        | Wait for it to end, then start the new one.                               |
| **Keploy: there is nothing to replay yet**                                                                                                                     | The project has no recording.                                                                                | Run **Keploy: Record** first.                                             |
| **Keploy runs this project's own test command, so it needs a trusted workspace.**                                                                              | The folder isn't trusted.                                                                                    | Select **Manage Workspace Trust**.                                        |
| Java builds through `mvn` or `gradle` on macOS                                                                                                                 | macOS strips Keploy's network hook from those launcher scripts.                                              | Use Linux for them.                                                       |

## Stage and CI

| Message                                                               | What it means                                                 | What to do                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Stage** or **Wire CI** _needs Git_                                  | VS Code's Git is off (`git.enabled`), or Git isn't installed. | Turn `git.enabled` on, or install Git. On a Mac, run `xcode-select --install`. |
| **Keploy: there are no changes to stage.**                            | Everything is already staged or committed.                    | Nothing to do.                                                                 |
| **Keploy: this folder is not in a Git repository VS Code has open**   | The project folder isn't part of an open repository.          | Open the repository's folder in VS Code, or run `git init`.                    |
| **There is no keploy.lock yet, so CI has no recordings to replay**    | Wire CI needs a recording.                                    | Record your tests first.                                                       |
| **Keploy: Wire CI for this project needs Keploy CLI 3.9.13 or later** | The installed CLI is too old for the CI recipe.               | Select **Update CLI**, or **Clear pin and update**.                            |

## Windows

| Message                                                        | What it means                                                                                                   | What to do                                                                  |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Windows shows a **Security Warning** about **Keploy MITM CA**. | Keploy is adding its certificate authority to your user's Trusted Root store, to record and replay HTTPS calls. | Select **Yes**. See [Run it on Windows](/universal-mocker/vscode/windows/). |
| **Keploy doesn't support Windows on Arm yet**                  | Keploy's Windows capture runs only on x64.                                                                      | Use an x64 PC, or run Keploy in WSL.                                        |
| **keploy.exe is running**                                      | A record or replay is using `keploy.exe`, so it can't be replaced.                                              | Select **Retry** when the run ends.                                         |
| **keploy.exe is held open by another program**                 | An antivirus scan or a backup has it open.                                                                      | Select **Retry** in a moment.                                               |

Still stuck? See the Universal Mocker [troubleshooting page](/universal-mocker/troubleshooting/) for what a failing record or replay prints, or write to support@keploy.io.
