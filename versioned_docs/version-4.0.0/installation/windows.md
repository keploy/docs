---
id: windows-installation
title: Running Keploy on Windows
sidebar_label: Install on Windows
description: "Install Keploy on Windows — natively with no Administrator needed, or with WSL or Docker."
tags:
  - windows
  - ebpf
  - windows installation
  - installation
  - installation-guide
keywords:
  - windows
  - ebpf
  - installation
---

# Installing Keploy on Windows

Keploy runs **natively on Windows** — you can record and replay an app that runs directly on Windows, with no WSL and no Docker. There is no eBPF on Windows, so Keploy instruments the application it starts and intercepts its network calls in user space. No driver loads and **you do not need Administrator**.

Native Windows support covers apps and test suites in **Go, Node.js, Python, Java (Java 8 or later), and .NET** on **Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on an x64 PC**. Natively on Windows, Keploy records and replays **HTTP/HTTPS (HTTP/2 included; outgoing HTTPS across Node.js, Python, Go 1.27+, Java 8+, and .NET, plus incoming HTTPS for Java 8+ and .NET), PostgreSQL, MySQL, MongoDB, Redis, and Kafka**, and includes portable parsers for GraphQL, plain-TCP gRPC (`h2c`), Amazon DynamoDB, Amazon SQS, Aerospike, Couchbase, Memcached, Apache HBase, Apache Pulsar, and Apache ZooKeeper (Redis, Kafka, Apache Pulsar, and Amazon SQS from Keploy 3.9.25). If your app runs in containers, use [Docker](#option-3-install-keploy-with-docker). On Windows on Arm, use [WSL](#option-2-install-keploy-with-wsl).

:::note Keploy needs a free account

`keploy record` and `keploy test` sign you in before they run. The first time you use either, Keploy prints a URL and opens your browser at [app.keploy.io](https://app.keploy.io) to sign in; the session is then cached in `%USERPROFILE%\.keploy\tokens.yaml` and reused.

- **No browser available** (a remote shell, a container): run with `--manual-login` and paste an API key from your Keploy Console when prompted.
- **CI, or any non-interactive run**: set `KEPLOY_API_KEY` (or pass `--api-key`) and Keploy skips the sign-in prompt entirely.
- **Offline**: the local mock loop — `keploy mock record --local` and `keploy mock replay --local` — is the one pair that runs without signing in. This is the mock loop, not a replacement for `keploy record` and `keploy test` — see [Mock your tests](/docs/universal-mocker/mock-your-tests/).

A free account is enough to record and replay. Free-tier runs are subject to a usage allowance.

:::

👉 **Choose your preferred method:**

- [Option 1: Run Keploy natively (recommended)](#option-1-run-keploy-natively)

- [Option 2: Install Keploy with WSL](#option-2-install-keploy-with-wsl)

- [Option 3: Install Keploy with Docker](#option-3-install-keploy-with-docker)

## Option 1: Run Keploy natively

:::note The VS Code extension

From version 3.1.9, the [Keploy VS Code extension](/docs/universal-mocker/vscode/windows/) sets Keploy up on Windows (extension 3.5.1 or later keeps Windows at Keploy CLI 3.13.0 or later). It installs the CLI by itself into `%LOCALAPPDATA%\.keploy\bin`, the folder the steps below use, so in VS Code's terminals you don't need step 1. To run `keploy` in other terminals, still add the folder to your user `Path`: run step 1's script, or only its `$dir = ...` line and the last four lines. If you installed Keploy before, the cleanup under step 1 still applies: an older `keploy.exe` earlier on your `Path` wins over the extension's in VS Code's terminals too. If you used version 3.0 of the extension, 3.1 removes the CLI copy 3.0 put in `%APPDATA%\.keploy\bin`; a `keploy.exe` you put there yourself stays.

:::

1. **Install Keploy.** Run this in PowerShell — a normal one, not as Administrator. It downloads `keploy.exe` into `%LOCALAPPDATA%\.keploy\bin` and adds that folder to your user `Path`:

   ```powershell
   & {
     $ErrorActionPreference = 'Stop'
     $ProgressPreference = 'SilentlyContinue'
     [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
     $dir = "$env:LOCALAPPDATA\.keploy\bin"
     New-Item -ItemType Directory -Force $dir | Out-Null
     $ver = ((Invoke-WebRequest -UseBasicParsing "https://keploy.io/ent/dl/latest/release.txt").Content.Trim() -replace '^refs/tags/v?|^v', '')
     $base = "https://keploy.io/ent/dl/$ver"
     $gz = "$dir\keploy.exe.gz"
     $new = "$dir\keploy.exe.new"
     $in = $gs = $out = $null
     try {
       Invoke-WebRequest -UseBasicParsing "$base/enterprise_windows_amd64.exe.gz" -OutFile $gz
       $sums = (Invoke-WebRequest -UseBasicParsing "$base/enterprise_${ver}_checksums.txt").Content
       $wantGz = (($sums -split "`r?`n" | Where-Object { $_ -match '\s+enterprise_windows_amd64\.exe\.gz$' } | Select-Object -First 1) -split '\s+')[0]
       $want = (($sums -split "`r?`n" | Where-Object { $_ -match '\s+enterprise_windows_amd64\.exe$' } | Select-Object -First 1) -split '\s+')[0]
       if (-not $wantGz -or -not $want) { throw "Missing checksum for enterprise_windows_amd64.exe" }
       $gotGz = (Get-FileHash -Path $gz -Algorithm SHA256).Hash
       if ($gotGz -ine $wantGz) { throw "Checksum mismatch for keploy.exe.gz (expected $wantGz, got $gotGz)" }
       $in = [IO.File]::OpenRead($gz)
       $gs = New-Object IO.Compression.GZipStream($in, [IO.Compression.CompressionMode]::Decompress)
       $out = [IO.File]::Create($new)
       $gs.CopyTo($out)
       $out.Dispose(); $out = $null
       $gs.Dispose(); $gs = $null
       $in.Dispose(); $in = $null
       $got = (Get-FileHash -Path $new -Algorithm SHA256).Hash
       if ($got -ine $want) { throw "Checksum mismatch for keploy.exe (expected $want, got $got)" }
       Unblock-File $new
       Move-Item -Path $new -Destination "$dir\keploy.exe" -Force
     } catch {
       throw "Keploy was not installed or updated: $($_.Exception.Message.TrimEnd('.')). If keploy is running, close it (and VS Code) and run these steps again."
     } finally {
       if ($out) { $out.Dispose() }
       if ($gs) { $gs.Dispose() }
       if ($in) { $in.Dispose() }
       Remove-Item $gz, $new -Force -ErrorAction SilentlyContinue
     }
     $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
     if ($userPath -notlike "*$dir*") {
       [Environment]::SetEnvironmentVariable("Path", "$userPath;$dir", "User")
     }
   }
   ```

   Open a new terminal so the updated `Path` takes effect, then check it with `keploy --version`. Restart VS Code as well if you use it: its terminals keep the `Path` VS Code started with. To update Keploy later, run the same steps again.

   **Prerequisites:** Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on an x64 PC, with Windows PowerShell 5.1 or PowerShell 7+ (`pwsh`). The snippet uses only built-in .NET APIs (`GZipStream` and `Get-FileHash`) with no external tools, and `keploy update` uses Go's built-in `compress/gzip` and `crypto/sha256`.

   The file is named `enterprise_windows_amd64.exe` for historical reasons — it is the code-signed `keploy` CLI (signed by Keploy Inc), and a free account is all you need. Always install or update Windows builds from `https://keploy.io/ent/dl/` using the script above (or `keploy update`); Windows binaries are not published on GitHub Releases.

   **If Windows blocks the file.** `keploy.exe` is code-signed by Keploy Inc. If you download it in a browser instead and SmartScreen shows "Windows protected your PC" on first run, right-click the file, choose **Properties**, check that the **Digital Signatures** tab lists **Keploy Inc**, and tick **Unblock** on the **General** tab (or run `Unblock-File` on it, as the script above does).

   **If you installed Keploy before.** Earlier versions of these steps put `keploy.exe` in `%USERPROFILE%\.keploy\bin`. Remove that copy and its `Path` entry, so that every terminal runs the CLI in `%LOCALAPPDATA%\.keploy\bin`:

   ```powershell
   $old = "$env:USERPROFILE\.keploy\bin"
   Remove-Item "$old\keploy.exe" -ErrorAction SilentlyContinue
   $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
   $kept = ($userPath -split ';' | Where-Object { $_ -and $_.TrimEnd('\') -ne $old }) -join ';'
   [Environment]::SetEnvironmentVariable("Path", $kept, "User")
   ```

   This removes only the old `keploy.exe`. Leave the rest of `%USERPROFILE%\.keploy` in place: it holds your sign-in. In a new terminal, `(Get-Command keploy).Source` should then print a path ending in `AppData\Local\.keploy\bin\keploy.exe`.

2. **Open a terminal.** An ordinary PowerShell or Terminal window is enough — Keploy does not need to run elevated.

3. **Record your app** — pass the command that starts it:

   ```powershell
   keploy record -c "<your app command>"
   ```

   For example:

   ```powershell
   keploy record -c "java -jar target\orders.jar"           # Java
   keploy record -c "dotnet bin\Release\net8.0\Orders.dll"  # .NET
   keploy record -c ".\myapp.exe"                           # Go
   keploy record -c "node server.js"                        # Node.js
   keploy record -c "python app.py"                         # Python
   ```

4. **Replay the recorded tests**:

   ```powershell
   keploy test -c "<your app command>"
   ```

   For a Java or .NET HTTPS app that Keploy launches, Keploy verifies through Windows that the connection belongs to the app it launched and trusts its certificate automatically.

For a complete Java and .NET HTTPS walkthrough with sample apps, see [Record and replay an HTTPS app on Windows](/docs/traffic-replay/run-locally/windows/).

### Mock your existing test suite on Windows

If you already have a test suite, use `keploy mock` to record its outgoing dependency calls once and replay the suite offline with no Administrator rights:

```powershell
# Go
keploy mock record -c "go test ./..."
keploy mock replay -c "go test ./..."

# Python (pytest)
keploy mock record -c "pytest"
keploy mock replay -c "pytest"

# JavaScript / TypeScript (Jest)
keploy mock record -c "npx jest"
keploy mock replay -c "npx jest"

# Java (Maven, JDK 8 or later)
keploy mock record -c "mvn test"
keploy mock replay -c "mvn test"
```

See [Mock your tests on Windows](/docs/universal-mocker/mock-your-tests/#windows) for `--lock`, `--local`, and CI usage, or [Run the extension on Windows](/docs/universal-mocker/vscode/windows/) to drive recordings and replays from VS Code.

:::note Setup requirements

- **OS and architecture:** Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on an **x86-64** PC, running 64-bit applications. On Windows on Arm, use [WSL](#option-2-install-keploy-with-wsl).
- **Start your app through Keploy:** Keploy instruments the application or test runner it starts, so launch your command through `keploy record -c`, `keploy test -c`, or `keploy mock record/replay -c`.
- **Incoming requests:** Keploy records plain HTTP (REST and GraphQL), incoming HTTPS to Java (Java 8 or later) and .NET apps, and server-sent events.
- **Universal Mocker:** Exact matching and per-test learning are built in by default on Windows x64. From Keploy 3.13.0, Go test binaries run on the frozen replay clock while non-Go test runners (`pytest`, `jest`, `playwright`, `mvn test`, `.NET`) run on the real clock by default (pass `keploy mock replay --freeze-time` explicitly to require strict clock freezing).
- **DNS:** During replay, Keploy intercepts your app's TCP connections and DNS lookups so a dependency that no longer exists is still answered from its mock; during Java and .NET recording (from Keploy 3.13.1), your app's connections and DNS lookups (including `SRV` lookups such as `mongodb+srv://`) go straight to your real dependencies while Keploy observes them passively. Names in your Windows `hosts` file are answered by Windows itself.

:::

### Live output and clean stop

From Keploy 3.13.0, Keploy starts your app or test command inside its own Windows pseudo console (ConPTY). Your application and test runner keep live line-buffered output and terminal colors in PowerShell, Command Prompt, and the VS Code terminal, and pressing **Ctrl+C** (or stopping a run from VS Code extension 3.5.1 or later, which sends Ctrl+C first, shows **Stopping…**, and offers **Force stop** if a run is still stopping after 10 seconds) sends Ctrl+C directly to the launched process so it shuts down cleanly.

### HTTPS needs no certificate

From Keploy 3.13.0, Keploy adds nothing to the Windows certificate store or to your JDK. For Java (Java 8 or later) and .NET apps, Keploy records incoming and outgoing HTTPS in-process with no certificate to install or trust — and from Keploy 3.13.1, captures both HTTPS and TLS connections to PostgreSQL, MySQL, and MongoDB passively without routing the app's connections through a proxy, redirecting its sockets, or adding a truststore to your JDK. For Node.js, Python, and Go (Go 1.27 or later; Keploy sets `GODEBUG=x509sslcertoverrideplatform=1` automatically so `go.mod` can stay on an earlier Go version), Keploy records and replays outgoing HTTPS using Keploy's per-run CA. During replay, Keploy automatically trusts the HTTPS server of the app it launched after verifying through Windows that the connection belongs to that process.

If you used an earlier version of Keploy, remove the `Keploy MITM CA` certificate it added to Windows. Update Keploy first, then run:

```powershell
keploy ca clean
```

Windows asks to confirm the removal: select **Yes**. If you ever ran Keploy as Administrator, run that command from an Administrator PowerShell.

### Troubleshoot Keploy on Windows

- **Keploy says Windows 10 version 1809 / Windows Server 2019 or later is required.** Native Windows execution requires Windows ConPTY, available in Windows 10 version 1809 or later, Windows 11, and Windows Server 2019 or later. Upgrade Windows, or run Keploy with [WSL](#option-2-install-keploy-with-wsl) or [Docker](#option-3-install-keploy-with-docker).

- **Microsoft Defender stops or quarantines `keploy.exe`.** `keploy.exe` is code-signed by Keploy Inc from Keploy 3.8.128. Defender flagged the unsigned 3.8.127 build as `Trojan:Win32/Gracing.I`, a false positive. Check the copy you have with `(Get-AuthenticodeSignature "$env:LOCALAPPDATA\.keploy\bin\keploy.exe") | Format-List Status, SignerCertificate`: its status should be `Valid`, and its signer certificate's subject should start with `CN=Keploy Inc,`. If it isn't, delete that `keploy.exe` and install the latest release with [step 1](#option-1-run-keploy-natively), or run **Keploy: Install or update the CLI** in VS Code. Don't add a Defender exclusion: a copy that fails this check isn't Keploy's signed build. If Defender still flags a copy that passes it, report it to Keploy and submit the file to Microsoft as a false positive.
- **SmartScreen blocks `keploy.exe`.** Select **More info** and check that the publisher is **Keploy Inc**. If it is, select **Run anyway**. If it says **Unknown publisher**, the file isn't Keploy's signed build: delete it and install again with [step 1](#option-1-run-keploy-natively).
- **Windows asks whether to install a certificate from "Keploy MITM CA".** That prompt comes from a version of Keploy older than 3.13.0. Select **No**, then update Keploy with [step 1](#option-1-run-keploy-natively).
- **Updating `keploy.exe` fails.** Windows doesn't let a running `keploy.exe` be replaced. End every Keploy run, then update again. In VS Code, the extension says _keploy.exe is running_ or _keploy.exe is held open by another program_ (such as an antivirus scan or a backup): select **Retry** once it has ended.
- **An Arm PC.** Keploy's native Windows capture runs only on x64 and refuses native runs on Windows on Arm, directing you to [WSL](#option-2-install-keploy-with-wsl).

## Option 2: Install Keploy with WSL

If you already have WSL, Go to Step 2.

1. **Enable WSL**

   Make sure you’re on:

   - **Windows 10** (version 2004 or later, build 19041+)
   - **Windows 11**

   Run the following command in PowerShell (as Administrator):

   ```shell
   wsl --install -d <Distribution Name>
   ```

👉 We recommend using **Ubuntu-22.04** for the best experience.
(You can choose a different distribution if needed.)

2. **Install Keploy Binary**
   Inside your WSL terminal, run:

   ```shell
   source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
   ```

3. **Verify Installation**

   ```bash
   keploy --version
   ```

   ✅ If you see the version number, Keploy is installed successfully!

## What's Next?

### 🎬 [Start Capturing Test Cases](/docs/traffic-replay/quickstart/local/)

Follow the [Local quickstart](/docs/traffic-replay/quickstart/local/) to record your running app's API calls as tests and mocks, then replay them offline.

---

## Option 3: Install Keploy with Docker

1. **Make sure Docker is installed**
   You’ll need **Docker Desktop** running on Windows.

2. **Create a Docker bridge network**

   ```bash
   docker network create keploy-network
   ```

3. **Install Keploy** with [Option 1, step 1](#option-1-run-keploy-natively). The `keploy` CLI runs on Windows and starts your app's container and Keploy's agent in Docker.

4. **Verify the installation**

   ```bash
   keploy --version
   ```

✅ If the version shows up, Keploy is installed successfully!

## What's Next?

🎬 Start Capturing Test cases

### ▶️ Record

```powershell
keploy record -c "docker run -p 8080:8080 --name <containerName> --network keploy-network <applicationImage>" --container-name "<containerName>" --build-delay 60
```

### 🧪 Test

```powershell
keploy test -c "docker run -p 8080:8080 --name <containerName> --network keploy-network <applicationImage>" --delay 10 --build-delay 60
```

## 🎉 Congratulations!

You’ve successfully set up **Keploy on Windows** — natively, or with **WSL** or **Docker**. Follow the [Local quickstart](/docs/traffic-replay/quickstart/local/) to record and replay your app end to end.
