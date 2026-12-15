---
id: windows
title: Run the extension on Windows
sidebar_label: Windows
pagination_label: Run the extension on Windows
description: "Use the Keploy VS Code extension on Windows 10 (1809+), Windows 11, and Windows Server 2019+: set it up with no administrator and no certificate, and what differs on Windows."
keywords:
  - keploy windows
  - keploy mitm ca
  - vs code windows
---

From extension 3.1.9, the extension sets Keploy up natively on **Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on x64 PCs** (3.4.0 and later add the guided onboarding sidebar, Safety-Net Home, Replay on Save, Failure view, and Dashboard; 3.5.1 and later pair with Keploy CLI 3.13.0 or later for Java 8+ and .NET HTTPS capture, live terminal output, graceful stop with **Force stop**, and multi-runtime test suites). No step needs an administrator: installing and updating the CLI, recording and replaying all run as you.

## Set it up

1. **Install the extension**, as [the overview](/universal-mocker/vscode/#install-the-extension) shows. It downloads `keploy.exe` into `%LOCALAPPDATA%\.keploy\bin`, checks it against the checksum Keploy publishes, and (from extension 3.5.1) keeps Windows at Keploy CLI 3.13.0 or later. `keploy.exe` is signed by **Keploy Inc**.
2. **Sign in and set up with your agent**, as on any platform.
3. **Record and replay** with **Keploy: Record** and **Keploy: Replay**, or let your agent run them.

## No certificate to trust

From Keploy CLI 3.13.0, Keploy adds no certificate to Windows or to your JDK, so there's nothing to trust. If Windows shows a **Security Warning** about **Keploy MITM CA**, an older CLI is running: select **No**, then run **Keploy: Install or update the CLI**.

To remove a certificate an older CLI added, run `keploy ca clean` in a terminal. Windows asks to confirm the removal: select **Yes**.

## What to know on Windows

- **Setup requirements.** Native capture requires **Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on an x64 PC**. On Windows on Arm, run Keploy in [WSL](/docs/installation/windows-installation/#option-2-install-keploy-with-wsl).
- **Live output and clean stop.** With Keploy CLI 3.13.0 or later and extension 3.5.1 or later, recordings and test runs stream live output with colors in VS Code's integrated terminal. Stopping a recording or replay from VS Code sends **Ctrl+C** to the task terminal first and shows **Stopping…** in the status bar and sidebar so Keploy stops your app or test process gracefully and finishes saving recorded tests, mocks, and reports before exiting (falling back to force-termination after 60 seconds); if a run is still stopping after 10 seconds, VS Code offers **Force stop** to terminate it immediately.
- **Universal Mocker (`KEPLOY_PROVEN=1`) across runtimes.** From Keploy CLI 3.13.0, proven mock runs (running `keploy mock` with `$env:KEPLOY_PROVEN = "1"`, which the VS Code extension sets automatically) work with Go (`go test`), Python (`pytest`), JavaScript/TypeScript (`jest`), Java (`mvn test`), and `.NET` suites on Windows: Go test binaries run on the frozen replay clock while non-Go test runners run on the real clock by default (pass `keploy mock replay --freeze-time` explicitly when you want strict frozen-clock enforcement).
- **HTTPS apps.** From Keploy CLI 3.13.0, Java (Java 8 or later) and `.NET` apps record and replay HTTPS without installing any certificate (passively without routing the app's connections through a proxy or adding a JDK truststore from CLI 3.13.1): during replay, Keploy verifies through Windows that the connection belongs to the app it launched and trusts its HTTPS server automatically (see [Record and replay an HTTPS app on Windows](/docs/traffic-replay/run-locally/windows/)).
- **DNS.** During replay, a name in your Windows `hosts` file is answered by Windows itself and every other lookup goes through Keploy, as on Linux; during Java and `.NET` recording (from CLI 3.13.1), DNS lookups go straight to your network while Keploy observes traffic passively.
- **Updating the CLI.** Windows doesn't let a running `keploy.exe` be replaced. While a record or replay runs, the extension stages the new CLI beside `keploy.exe` and activates it automatically once `keploy.exe` is free, or on the next start.
- **From a terminal.** The same `keploy mock record` and `keploy mock replay` commands run in PowerShell or Command Prompt, with no administrator. See [Mock your tests on Windows](/docs/universal-mocker/mock-your-tests/#windows) and [Windows installation](/docs/installation/windows-installation/).

## Troubleshooting

- **"Windows support is coming soon", "comes in the next release", or "Keploy runs on Windows from Keploy CLI 3.9.19 … keploy.io could not be reached".** Windows is supported: update the Keploy extension to **3.5 or later**. Versions 3.1.0 to 3.1.6 didn't include Windows, and 3.1.7 and 3.1.8 block Windows whenever the lookup to `keploy.io` fails. Open **Extensions** (`Ctrl+Shift+X`), select **Keploy**, select **Update** (or **Restart Extensions**), then run **Developer: Reload Window**. Version 3.5 needs VS Code 1.125 or later, so if **Update** isn't offered, update VS Code first (**Help > Check for Updates**; in Cursor or Windsurf, update to its latest release). If you are already on 3.5 or later and still see `keploy.io could not be reached`, check your connection to `app.keploy.io` and `api.keploy.io` (and `HTTPS_PROXY`, if you use one), then select **Try again**.
- **"keploy.exe is running".** A record or replay is using it. Select **Retry** when the run ends.
- **"keploy.exe is held open by another program".** An antivirus scan or a backup has it open. Select **Retry** in a moment.
- **Microsoft Defender or SmartScreen stops `keploy.exe`.** See [Troubleshoot Keploy on Windows](/docs/installation/windows-installation/#troubleshoot-keploy-on-windows).
