---
id: windows
title: Run the extension on Windows
sidebar_label: Windows
pagination_label: Run the extension on Windows
description: "Use the Keploy VS Code extension on Windows 10 and 11: the certificate prompt on the first run, Windows on Arm, sessions with no desktop, and what else differs."
keywords:
  - keploy windows
  - keploy mitm ca
  - vs code windows
---

From extension 3.1.9, the extension sets Keploy up natively on Windows 10 and 11 on x64 PCs, with Keploy CLI 3.9.26 or later (3.4.0 and later add the guided onboarding sidebar, Safety-Net Home, Replay on Save, Failure view, and Dashboard). No step needs an administrator: installing and updating the CLI, recording, replaying and trusting Keploy's certificate all run as you.

## Set it up

1. **Install the extension**, as [the overview](/universal-mocker/vscode/#install-the-extension) shows. It downloads `keploy.exe` into `%LOCALAPPDATA%\.keploy\bin`, checks it against the checksum Keploy publishes, and keeps it at Keploy CLI 3.9.26 or later. `keploy.exe` is signed by **Keploy Inc**.
2. **Sign in and set up with your agent**, as on any platform.
3. **Trust Keploy's certificate, once.** See below.
4. **Record and replay** with **Keploy: Record** and **Keploy: Replay**, or let your agent run them.

## Trust Keploy's certificate

To record and replay your tests' HTTPS calls, Keploy adds its own certificate authority to your Windows user's **Trusted Root** store.

- On the first record or replay, Keploy saves its certificate authority in `%LOCALAPPDATA%\Keploy\ca`, and Windows shows a **Security Warning** asking whether to install a certificate from a certification authority claiming to represent **Keploy MITM CA**. Select **Yes**. The run waits for your answer, and later runs reuse that trusted CA with no prompt.
- If you select **No**, Keploy skips adding the CA to the Windows store (and remembers your answer in `%LOCALAPPDATA%\Keploy\ca\trust-declined`, so a later elevated run with no desktop as the same Windows user never falls back to the machine store either) and continues by passing the CA file through environment variables for Node.js, Python, OpenSSL, Cargo, Go (`go.mod` 1.27+), and Java. Runtimes that read only the Windows store (`.NET`, PowerShell, and older Go) fail outgoing HTTPS calls until you run the printed `certutil` command or select **Yes** on a later desktop run (desktop runs ask again until the CA is trusted).

## What differs on Windows

- **Windows on Arm.** Keploy doesn't support it yet: its Windows capture runs only on x64. On an Arm PC, the extension says so, downloads no CLI and starts no command. To use Keploy there, run it in WSL, as the [Windows guide](/docs/installation/windows-installation/#option-2-install-keploy-with-wsl) shows.
- **Non-Go test suites in proven mode.** Universal Mocker proven runs (`KEPLOY_PROVEN=1 keploy mock`, which the VS Code extension runs) refuse non-Go test processes on Windows with `clock_not_frozen`. API-mode `keploy record -c` and `keploy test -c` are unaffected.
- **`.NET` status.** `.NET` is not a supported native runtime on Windows: outgoing HTTPS calls work once you trust Keploy's CA in the Windows store, while incoming HTTPS and SQL Server are not supported.
- **No desktop.** A session with no desktop, such as a CI runner's service, an OpenSSH session or a scheduled task, can't show the certificate prompt. Keploy then gives its certificate to Node.js, Python, OpenSSL, curl, Cargo, Go (`go.mod` 1.27+), and Java apps through the variables each one reads. `.NET`, PowerShell, and Go apps built with `go.mod` below 1.27 read only the Windows store: trust the certificate once from a desktop session as the same Windows user, or run the `certutil -user -addstore ROOT` command Keploy prints. For machine-store, Administrator, LocalSystem and NETWORK SERVICE runners, see [Troubleshoot Keploy on Windows](/docs/installation/windows-installation/#troubleshoot-keploy-on-windows).
- **DNS.** A name in your Windows `hosts` file is answered by Windows itself. Every other lookup goes through Keploy, as on Linux.
- **Updating the CLI.** Windows doesn't let a running `keploy.exe` be replaced. While a record or replay runs, the extension stages the new CLI beside `keploy.exe` and activates it automatically once `keploy.exe` is free, or on the next start.
- **From a terminal.** The same `keploy mock record` and `keploy mock replay` commands run in PowerShell or Command Prompt, with no administrator. See [Mock your tests](/docs/universal-mocker/mock-your-tests/) and [Windows installation](/docs/installation/windows-installation/).

## Troubleshooting

- **"Windows support is coming soon", "comes in the next release", or "Keploy runs on Windows from Keploy CLI 3.9.19 … keploy.io could not be reached".** Windows is supported: update the Keploy extension to **3.5 or later**. Versions 3.1.0 to 3.1.6 didn't include Windows, and 3.1.7 and 3.1.8 block Windows whenever the lookup to `keploy.io` fails. Open **Extensions** (`Ctrl+Shift+X`), select **Keploy**, select **Update** (or **Restart Extensions**), then run **Developer: Reload Window**. Version 3.5 needs VS Code 1.125 or later, so if **Update** isn't offered, update VS Code first (**Help > Check for Updates**; in Cursor or Windsurf, update to its latest release). If you are already on 3.5 or later and still see `keploy.io could not be reached`, check your connection to `app.keploy.io` and `api.keploy.io` (and `HTTPS_PROXY`, if you use one), then select **Try again**.
- **"keploy.exe is running".** A record or replay is using it. Select **Retry** when the run ends.
- **"keploy.exe is held open by another program".** An antivirus scan or a backup has it open. Select **Retry** in a moment.
- **Microsoft Defender or SmartScreen stops `keploy.exe`.** See [Troubleshoot Keploy on Windows](/docs/installation/windows-installation/#troubleshoot-keploy-on-windows).
