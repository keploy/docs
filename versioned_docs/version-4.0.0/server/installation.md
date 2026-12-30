---
id: install
title: "Universal Mocker quickstart"
sidebar_label: Universal Mocker (CLI)
pagination_label: "Universal Mocker quickstart"
interface_switch: paths
pagination_next: universal-mocker/guides/ci
description: "Install the Keploy CLI on Linux, macOS or Windows, natively or with Docker, Podman, Lima or WSL. Then mock your test suite's databases, queues and APIs with keploy mock, or record the API calls your running app serves as tests and mocks, and replay them with every dependency off."
tags:
  - hello-world
  - linux
  - ebpf
  - installation
  - install
  - macos
  - windows
  - docker
  - podman
keywords:
  - hello-world
  - ebpf
  - installation
  - install
  - ubuntu
  - linux
  - API Test generator
  - Auto Testcase generation
  - installation-guide
  - server-setup
  - macos
  - windows
  - keploy record
  - keploy test
  - podman
  - lima
  - wsl
  - docker
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import HowTo from '@site/src/components/HowTo';
import RunWherePicker from '@site/src/components/RunWherePicker';

<HowTo
name="Record and replay your app with Keploy"
description="Install the Keploy CLI, sign in, record your app's API calls as tests and mocks, and replay them."
totalTime="PT5M"
estimatedCost={{currency: "USD", value: "0"}}
tools={["A terminal", "curl"]}
supplies={["Linux (kernel >= 5.10, with sudo), macOS (Apple silicon, or Intel from CLI 3.9.23), or Windows on x86-64"]}
visible={false}
steps={[
{
name: "Download and install the Keploy binary",
text: "On Linux or macOS, run: source /dev/stdin <<<\"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')\". On Windows, download and decompress https://keploy.io/ent/dl/latest/enterprise_windows_amd64.exe.gz as keploy.exe into a folder on your PATH.",
url: "#install",
},
{
name: "Sign in",
text: "Run: keploy login, and approve the code it shows in your browser.",
url: "#sign-in",
},
{
name: "Record API calls for your app",
text: "Run: keploy record -c \"CMD_TO_RUN_APP\" (for example, keploy record -c \"go run main.go\"), send your app some requests, then press Ctrl+C.",
url: "#record",
},
{
name: "Replay the recorded tests",
text: "Run: keploy test -c \"CMD_TO_RUN_APP\" --delay 10 to replay the test cases with every dependency mocked.",
url: "#replay",
},
]}
/>

<TestSuite>

Universal Mocker runs the tests you already have with their databases, queues and APIs switched off. You run your test command under `keploy mock record` once, with the real dependencies up, and Keploy saves every call your tests make with its answer. After that, `keploy mock replay` runs the same command and answers each call from the recording. You write no mock code and change no test. It takes about 5 minutes, plus two runs of your tests.

</TestSuite>

<RunningApp>

Keploy starts your app, records each request it serves as a **test**, and each call it makes to answer it (a database query, another service) as a **mock**. `keploy test` then replays the requests, answers every call from the mocks, and compares the responses. Your database and the services your app calls don't need to run.

</RunningApp>

This page is the whole path: install the CLI on your platform, sign in, record, replay and commit. To know more, read the [overview](/docs/universal-mocker/overview/). Want to try it on a sample app first? Follow the [Python sample](/docs/universal-mocker/mock-quickstart/), or the [Go](/docs/universal-mocker/quickstarts/go/), [Java](/docs/universal-mocker/quickstarts/java/), [Node.js (Jest)](/docs/universal-mocker/quickstarts/jest/), [Playwright](/docs/universal-mocker/quickstarts/playwright/) or [Docker Compose](/docs/universal-mocker/quickstarts/docker-compose/) quickstart. Prefer your editor? Use the [VS Code extension](/docs/universal-mocker/vscode/).

<RunWherePicker />

<TestSuite>

<AgentPrompt placement="docs_page_prompt_test_suite">

I want my existing test suite to run with its databases, queues and APIs switched off, using Keploy's Universal Mocker. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: run `keploy --version`, check my OS (Linux needs `sudo` for Keploy's agent; macOS 13 or later; Windows 10 version 1809+, Windows 11, or Windows Server 2019+ on x64), find my test command (TEST_COMMAND) and the dependencies my tests call. On macOS, use the test runner itself, not a launcher such as `npm test`. If Keploy is missing, install it the way the page's tab for my OS shows and tell me what you installed.
2. Ask me only what you can't find out yourself, and explain each choice in one line: keep the recording in my repository with `--local` (no sign-in), or in Keploy Cloud (the default, after `keploy login`).
3. With my dependencies up, record with `keploy mock record -c "TEST_COMMAND"` (plus `--local` if I chose it; for Go, put `-count=1` in the command so the tests run instead of reusing a cached result), and check that the recording was written (`keploy/default/mocks.yaml` with `--local`).
4. Ask me before you stop any dependency. With them off, replay with `keploy mock replay -c "TEST_COMMAND"` and the same flags, and show me what passed and failed. With the open-source `keploy`, Redis must stay up.
5. If a call missed its recording and the new call is expected, start that dependency and replay with `--on-miss record` to add it, then replay again with it off.
6. Check it worked: with the dependencies off, my tests pass as they did with them up.
7. Tell me what you did and what to commit (`keploy.yml` and the `keploy/` folder for a local recording), then offer the next step: running the replay in CI (https://keploy.io/docs/universal-mocker/guides/ci.md).

Stop and ask me before you sign in to Keploy, stop my services, or commit. When sign-in or `sudo` needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

</TestSuite>

<RunningApp>

<AgentPrompt placement="docs_page_prompt_running_app">

I want Keploy installed on this machine, my app's API calls recorded as tests and mocks with `keploy record`, and those tests replayed with `keploy test` with every dependency mocked. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: my OS and architecture, `keploy --version`, whether my app runs natively or in Docker or Docker Compose, the command that starts it (CMD_TO_RUN_APP), and whether `keploy.yml` and a `keploy/` folder already hold recordings. If Keploy is missing, install it the way the page's tab for my OS shows (on Linux and macOS, `https://keploy.io/install.sh`; for Docker, also `docker network create keploy-network`), check `keploy --version`, and tell me what you installed.
2. Ask me only what you can't find out yourself, and explain each choice in one line: run natively or in Docker; keep data in Keploy Cloud (the default, a free account) or self-hosted (Enterprise plan); whether you send the requests to record (then ask me for the endpoints) or I do. On macOS, confirm the app's real executable with me (a built binary, `node server.js`, my JDK's `java`), not a launcher such as `npm start`.
3. Sign me in with `keploy login`. With no browser here, run `keploy login --no-wait`, give me the link and code, and run `keploy login --finish` once I approve.
4. Record from my project's folder with `keploy record -c "CMD_TO_RUN_APP"` (in Docker, my `docker run` or `docker compose up` command with `--container-name CONTAINER_NAME`). Send the requests, then stop with Ctrl+C, or use `--record-timer 2m` if you can't press it. Check it logs `Keploy has captured test cases` and ends with a `COMPLETE TESTRUN SUMMARY`.
5. Replay with `keploy test -c "CMD_TO_RUN_APP" --delay 10` and show me what passed and failed. For a failure, show me the difference before you suggest anything.
6. Check it worked: the replay's `COMPLETE TESTRUN SUMMARY` shows `Total test failed: 0` and a test report link.
7. Tell me what you did and what changed, and what to commit (`keploy.yml` and the `keploy/` folder; `keploy/.gitignore` keeps `mocks.yaml` and `reports/` out), then offer the next step: replaying on every pull request (https://keploy.io/docs/ci-cd/overview.md).

Stop and ask me before you change my shell profile, sign in, create a key, send requests to my app, or commit. When sign-in or `sudo` needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

</RunningApp>

<details>
<summary>Prerequisites and supported platforms</summary>

It runs natively, with no VM and no Docker:

- **Linux** (kernel 5.10 or later): Keploy intercepts calls with eBPF, which needs root. Run `keploy` as your own user; it asks for `sudo` itself when a command needs it.
- **macOS** 13 (Ventura) or later, on Apple silicon, or on an Intel Mac from Keploy 3.9.23 with the install script (Homebrew is Apple silicon only): in user space, with no `sudo`. From Keploy 3.9.25 for Redis, Kafka, Apache Pulsar and Amazon SQS, natively it understands the same services as Linux (HTTP/HTTPS including HTTP/2, GraphQL, gRPC, PostgreSQL, MySQL, MongoDB, Redis, Kafka, Aerospike, Couchbase, Memcached, Apache HBase, Apache Pulsar, Amazon SQS, Amazon DynamoDB and Apache ZooKeeper) for Go, Node.js, Python and Java apps. Calls to any other service are captured only as raw bytes and usually don't replay; for containerized apps, run [with Docker](/docs/installation/macos-installation/#option-3-install-keploy-with-docker).
- **Windows** (x86-64): the same commands, with `keploy.exe` installed as [the Windows guide](/docs/installation/windows-installation/#option-1-run-keploy-natively) shows.

On Windows on ARM, run Keploy in WSL.

- **Docker route:** Docker Desktop 4.25.2 or later (macOS, Windows) or Docker Engine (Linux).
- **Disk space:** about 400 MB free for the CLI (the binary is about 285 MB on macOS and 380 MB on Linux).
- **Account:** a free [Keploy account](https://app.keploy.io) to record and replay, except for `keploy mock` with `--local`, which needs none.

</details>

## 1. Install Keploy {#install}

<a id="1-install-the-cli"></a>

The tab for your operating system is selected for you. Native installs need no VM and no Docker; use the Docker tab if your app runs in containers.

<Tabs groupId="install-os">
<TabItem value="linux" label="Linux">
<br />

<details>
<summary>Linux requirements</summary>

Make sure your Linux kernel version is **5.10 or higher**.

</details>

**Choose how to install:**

<Tabs groupId="linux-method">
<TabItem value="linux-native" label="Native">
 <br />

#### 1. Install Keploy CLI

```bash
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

**Prerequisites:** `bash`, `curl`, and `sha256sum` (from `coreutils`, or `shasum`, required to verify downloads). `gzip` is recommended for ~64% smaller downloads; when `gzip` is absent, the installer falls back to the SHA-256-verified uncompressed binary. `keploy update` requires no external tools.

#### 2. Verify the installation

```bash
keploy --version
```

The last line shows the version you installed (yours may be newer):

```output
🐰 Keploy: 2026-11-30T23:28:58+05:30   INFO   Starting Keploy {"version": "3.9.31", "apiServerURL": "https://api.keploy.io", "inDocker": false}
Keploy 3.9.31
```

If your shell says `keploy: command not found`, open a new terminal so it picks up the updated `PATH`.

</TabItem>

<TabItem value="docker-linux" label="Docker">

#### Install Keploy with Docker on Linux

1. **Make sure Docker is installed**: You’ll need Docker installed on Linux

2. **Install Keploy**

```bash
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

3. **Create the Docker network** your app's container and Keploy share:

```bash
docker network create keploy-network
```

4. **Verify the installation**

```bash
keploy --version
```

The last line shows the version you installed (yours may be newer):

```output
🐰 Keploy: 2026-11-30T23:28:58+05:30   INFO   Starting Keploy {"version": "3.9.31", "apiServerURL": "https://api.keploy.io", "inDocker": false}
Keploy 3.9.31
```

If your shell says `keploy: command not found`, open a new terminal so it picks up the updated `PATH`.

</TabItem>

<TabItem value="podman-linux" label="Podman">

#### Install Keploy with Podman on Linux

Keploy records and tests applications that run in **rootful** Podman, started with `podman run` (or `podman compose`, below). Its agent loads eBPF, which a rootless Podman can't grant, so Keploy runs as root and drives the rootful Podman. See [Platform requirements](/docs/concepts/platform-requirements/#podman) for the details.

1. **Make sure Podman is installed** on the Linux machine that runs your app. A Podman set up as a podman-remote client isn't supported.

2. **Install Keploy.** Podman needs v3.8.60 or later; re-run this to update an older Keploy.

```bash
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

The installer may say Docker isn't found; with Podman, ignore it.

3. **Build or pull your application's image with `sudo podman`**, since images in your rootless Podman aren't visible to Keploy, and create a network:

```bash
sudo podman build -t APP_IMAGE .
sudo podman network exists keploy-network || sudo podman network create keploy-network
```

Replace `APP_IMAGE` with your app's image name.

4. **Record and test.** The first `keploy record` asks you to sign in (see [2. Sign in](#sign-in) below).

```bash
keploy record -c "podman run --rm --name CONTAINER_NAME --network keploy-network -p 8080:8080 APP_IMAGE"
```

Replace `CONTAINER_NAME` with your app's container name and `APP_IMAGE` with your app's image name.

```bash
keploy test -c "podman run --rm --name CONTAINER_NAME --network keploy-network -p 8080:8080 APP_IMAGE" --delay 10
```

**With compose:** `podman compose` (Podman 4.7 or later; Keploy is tested with Podman 5) works with Docker Compose v2 or later (`docker-compose`) as its compose provider, on a host that runs systemd, which Podman's healthchecks need. Name the application's container, as with Docker Compose:

```bash
keploy record -c "podman compose up" --container-name "CONTAINER_NAME"
```

Replace `CONTAINER_NAME` with your app's container name.

podman-compose isn't supported.

If the rootful `podman.socket` is enabled (`sudo systemctl enable --now podman.socket`), Keploy uses it; otherwise it starts Podman's API service for the run and stops it when Keploy exits.

</TabItem>
</Tabs>
</TabItem>

<TabItem value="macos" label="macOS">
<br />

<details>
<summary>What Keploy supports natively on macOS</summary>

Keploy runs **natively** on Macs with macOS 13 (Ventura) or later, on Apple silicon, or on Intel from Keploy 3.9.23: no Lima VM, no Docker and no `sudo`. From Keploy 3.9.25 for Redis, Kafka, Apache Pulsar and Amazon SQS, natively it understands the same services as Linux, **HTTP/HTTPS (HTTP/2 included), GraphQL, gRPC, PostgreSQL, MySQL, MongoDB, Redis, Kafka, Aerospike, Couchbase, Memcached, Apache HBase, Apache Pulsar, Amazon SQS, Amazon DynamoDB and Apache ZooKeeper**, for Go, Node.js, Python and Java apps. Calls to any other service are captured only as raw bytes and usually don't replay.

- Your app runs in containers? Use the **Docker** tab.
- The Docker tab uses the same `keploy` CLI, which runs on your Mac.

</details>

**Choose how to install:**

<Tabs groupId="macos-method">

<TabItem value="macos-native" label="Native">
<br />

#### 1. Install Keploy CLI

```bash
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

This installs `keploy` into `~/.keploy/bin` for your user — it never asks for `sudo`. Prefer Homebrew? `brew install keploy/tap/keploy` installs the same CLI (Apple silicon only). Use the `keploy/tap` name: a plain `brew install keploy` installs an older open-source build from Homebrew's core formulae.

**Prerequisites:** `curl`, `/usr/bin/gzip`, and `/usr/bin/shasum` (all built into macOS; Homebrew unpacks `.gz` natively on Apple silicon, and `keploy update` requires no external tools).

#### 2. Verify the installation

```bash
keploy --version
```

#### 3. Good to know

- **Start your app itself, not a launcher.** macOS removes Keploy from anything a launcher such as `npm start`, `mvn` or a wrapper shell script re-spawns. Build first, then record the app directly: `node server.js`, your Go binary (`go build -o app .` then `./app`, rather than `go run`) or your jar. Keploy warns you if it could not attach.
- **Use your own Python and Java.** Apple's `/usr/bin/python3` and `/usr/bin/java` are protected by macOS and record nothing. Use a Homebrew or uv Python, or a virtualenv built on one — with pyenv, its real interpreter (`$(pyenv which python3)`), not the shim — and your JDK's own `java`: `"${JAVA_HOME:-$(/usr/libexec/java_home)}/bin/java" -jar target/<your-app>.jar` (any `java` on your `PATH` other than Apple's `/usr/bin/java`, such as SDKMAN's or Homebrew's, works as it is).
- **HTTPS works out of the box.** Keploy trusts its certificate for your app's process only — nothing is added to your keychain. Apps that pin their own certificates are the exception.

See [Installing Keploy on macOS](/docs/installation/macos-installation/) for more.

</TabItem>

<TabItem value="lima" label="Lima">

#### Install Keploy with Lima

Lima runs Keploy inside a Linux VM on macOS. The **Native** tab needs no VM.

1. **Check if Lima is installed**: If you already have a Lima instance, make it writable (see step 3) and go to Step 5, using its name in place of `debian-12`.

2. **Install Lima**

```bash
brew install lima
```

3. **Create a Debian instance** \[or any instance of your choice]

```bash
limactl create --mount-writable template://debian-12
```

Lima mounts your Mac's home folder read-only by default; `--mount-writable` lets Keploy write its test files into your project. If you already have an instance, stop it if it's running (`limactl stop <name>`), then make it writable with `limactl edit <name> --mount-writable --start`.

4. **Start the instance**

```bash
limactl start debian-12
```

5. **Enter the Linux shell**

```bash
limactl shell debian-12
```

6. **Install Keploy inside Lima**, from the VM's own home directory

```bash
cd ~ && source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

Then `cd` into your project under `/Users/<you>/…` to record it. Lima shares only your home folder with the VM, so keep the project there. The VM is a plain Debian install: install your app's runtime (Go, Node.js, JDK, Python) inside it, or build a Linux binary on your Mac (for Go, `GOOS=linux GOARCH=arm64 go build -o app .`).

7. **Verify the installation**

```bash
keploy --version
```

The last line shows the version you installed (yours may be newer):

```output
🐰 Keploy: 2026-11-30T23:28:58+05:30   INFO   Starting Keploy {"version": "3.9.31", "apiServerURL": "https://api.keploy.io", "inDocker": false}
Keploy 3.9.31
```

If your shell says `keploy: command not found`, open a new terminal so it picks up the updated `PATH`.

</TabItem>

<TabItem value="docker-mac" label="Docker">

#### Install Keploy with Docker on macOS

:::note The CLI runs on your Mac
Your application and Keploy's agent run in containers here, but the `keploy` CLI installed in step 2, which starts them both, runs on your Mac: macOS 13 or later, on Apple silicon, or on Intel from Keploy 3.9.23.
:::

1. **Make sure Docker is installed**: You’ll need Docker Desktop running on macOS.

2. **Install Keploy**

```bash
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

3. **Create the Docker network** your app's container and Keploy share:

```bash
docker network create keploy-network
```

4. **Verify the installation**

```bash
keploy --version
```

The last line shows the version you installed (yours may be newer):

```output
🐰 Keploy: 2026-11-30T23:28:58+05:30   INFO   Starting Keploy {"version": "3.9.31", "apiServerURL": "https://api.keploy.io", "inDocker": false}
Keploy 3.9.31
```

If your shell says `keploy: command not found`, open a new terminal so it picks up the updated `PATH`.

</TabItem>
</Tabs>
</TabItem>

<TabItem value="windows" label="Windows">
<br />

<details>
<summary>What Keploy supports natively on Windows</summary>

Keploy runs **natively** on Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later (x86-64): no WSL, no Docker and no Administrator. From Keploy 3.9.25 for Redis, Kafka, Apache Pulsar and Amazon SQS, natively it understands the same outgoing dependency services as Linux and macOS, **HTTP/HTTPS (HTTP/2 included; outgoing HTTPS from Go needs Go 1.27 or later), GraphQL, gRPC (plain-TCP `h2c` on native Windows), PostgreSQL, MySQL, MongoDB, Redis, Kafka, Aerospike, Couchbase, Memcached, Apache HBase, Apache Pulsar, Amazon SQS, Amazon DynamoDB and Apache ZooKeeper**. For incoming requests on native Windows, Keploy records plain HTTP, HTTPS to Java (Java 8 or later) and .NET apps ([try it](/docs/traffic-replay/run-locally/windows/)), and server-sent events. You can also run your existing test suite offline with `keploy mock` ([see Windows guide](/docs/universal-mocker/mock-your-tests/#windows)).

- Your app runs in containers? Use the **Docker** tab.
- On Windows on ARM, use the **WSL** tab.

</details>

**Choose how to install:**

<Tabs groupId="windows-method">
  <TabItem value="windows-native" label="Native">
 <br />

#### 1. Install Keploy

**Prerequisites:** Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on an x64 PC, with Windows PowerShell 5.1 or PowerShell 7+ (`pwsh`) (uses only built-in .NET `GZipStream` and `Get-FileHash`; no external tools needed, and `keploy update` requires no external tools).

Run this in **PowerShell** — a normal one; Keploy does not need Administrator. It downloads `keploy.exe` into `%LOCALAPPDATA%\.keploy\bin`, the folder the [VS Code extension](/docs/universal-mocker/vscode/) uses from version 3.1.9, and adds that folder to your user `PATH`. If an earlier install put `keploy.exe` in `%USERPROFILE%\.keploy\bin`, remove it [as the Windows guide shows](/docs/installation/windows-installation/#option-1-run-keploy-natively):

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

The file is named `enterprise_windows_amd64.exe` for historical reasons — it is the `keploy` CLI, and a free account is all you need.

#### 2. Open a new terminal

Close your terminals and open a new one, so it picks up the new `PATH`. If you face issues, make sure `cmd.exe` and `powershell.exe` (their default Windows paths) are on your `PATH`: Keploy starts your app through `cmd.exe`.

#### 3. Verify the installation

In the new terminal:

```powershell
keploy --version
```

The last line shows the version you installed (yours may be newer):

```output
🐰 Keploy: 2026-11-30T23:28:58+05:30   INFO   Starting Keploy {"version": "3.9.31", "apiServerURL": "https://api.keploy.io", "inDocker": false}
Keploy 3.9.31
```

If PowerShell says `keploy` is not recognized, open a new terminal so it picks up the updated `PATH`.

  </TabItem>

  <TabItem value="wsl" label="WSL">

#### Install Keploy with WSL

If you already have WSL, go to Step 2.

Note: Make sure you’re on:

- **Windows 10** (version 2004 or later, build 19041+)
- **Windows 11**

Run the following command in PowerShell (as Administrator):

1. **Enable WSL**

```shell
wsl --install -d DISTRIBUTION
```

Replace `DISTRIBUTION` with a distribution name from `wsl --list --online`.

We recommend **Ubuntu 22.04**.
(You can also choose a different distribution if needed.)

2. **Install Keploy Binary**
   Inside your WSL terminal, run:

```shell
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

3. **Verify the installation**

```bash
keploy --version
```

The last line shows the version you installed (yours may be newer):

```output
🐰 Keploy: 2026-11-30T23:28:58+05:30   INFO   Starting Keploy {"version": "3.9.31", "apiServerURL": "https://api.keploy.io", "inDocker": false}
Keploy 3.9.31
```

If your shell says `keploy: command not found`, open a new terminal so it picks up the updated `PATH`.

</TabItem>

<TabItem value="docker-windows" label="Docker">

#### Install Keploy with Docker on Windows

1. **Make sure Docker is installed** : You’ll need **Docker Desktop** running on Windows.

2. **Install Keploy**: follow steps 1–2 of the **Native** tab. The `keploy` CLI runs on Windows and starts your app's container and Keploy's agent in Docker.

3. **Create the Docker network** your app's container and Keploy share:

```powershell
docker network create keploy-network
```

4. **Verify the installation** in a new terminal:

```powershell
keploy --version
```

The last line shows the version you installed (yours may be newer):

```output
🐰 Keploy: 2026-11-30T23:28:58+05:30   INFO   Starting Keploy {"version": "3.9.31", "apiServerURL": "https://api.keploy.io", "inDocker": false}
Keploy 3.9.31
```

</TabItem>
</Tabs>
</TabItem>
</Tabs>

<details>
<summary>What the install script does</summary>

On Linux and macOS, `install.sh`:

- downloads the `keploy` binary (about 285 MB on macOS, 380 MB on Linux) into `~/.keploy/bin`, or `/usr/local/bin` when run as root or in CI;
- adds `~/.keploy/bin` to your `PATH` in `~/.zshrc` or `~/.bashrc` (for other shells it prints the line to add);
- sends an install event to Keploy: an installation ID, OS, architecture, Keploy version, whether it runs in CI, and in CI the repository name;
- prints the next steps.

It writes nothing in your current folder. To read it first, download it and run it yourself:

```bash
curl -fsSL https://keploy.io/install.sh -o keploy-install.sh
less keploy-install.sh
bash keploy-install.sh
```

The same two-step form works from shells that can't run the one-liner, such as fish.

</details>

## 2. Sign in {#sign-in}

<a id="2-sign-in"></a>

<TestSuite>

To keep the recording in your repository with `--local`, you need no Keploy account: skip to [step 3](#record-tests). To keep it in Keploy Cloud and share it with your team, sign in.

</TestSuite>

Signing in needs a free Keploy account.

```bash
keploy login
```

It prints a link and a code, and opens your browser at [app.keploy.io](https://app.keploy.io) to approve them. Keploy keeps the session and reuses it for every later command. If you skip this step, your first `keploy record` signs you in the same way.

- **No browser on this machine** (a remote shell): `keploy login --no-wait` prints the link and code to open on another device; run `keploy login --finish` after you approve. Or `keploy login --manual-login` asks for a [personal access token](#create-a-personal-access-token) (it starts with `kep_`).
- **CI, or any run with nobody at the keyboard**: set `KEPLOY_API_KEY`, and Keploy never opens a browser.

<details>
<summary>More sign-in options: headless, manual, CI and service-account keys</summary>

<Tabs>
<TabItem value="browser" label="Browser Login (Default)">

Keploy opens a browser window where you approve the sign-in:

```bash
keploy login
```

If the browser cannot open automatically, Keploy prints a verification link and user code that you can open on any device:

```output
To sign in to Keploy, open:

  https://app.keploy.io/activate

and enter the code  <USER_CODE>

Approve it only if you started this sign-in yourself. The code expires in 15 minutes.
Waiting up to 3 minutes for approval... (Ctrl-C to cancel)
```

In a shell with no terminal (a CI job or a coding agent), `keploy record` and `keploy test` don't start a browser sign-in. They stop with:

```output
Error: not signed in: stdin is not a terminal, so nobody here can approve a sign-in; run `keploy login` first, or set KEPLOY_API_KEY to an API key from the Keploy dashboard
```

#### Headless, remote, or AI-agent login (split flow)

On a machine without a browser, or from an AI coding agent whose shell shows command output only after a command exits, split the sign-in into two steps:

```bash
# Print the verification link and user code and exit immediately
keploy login --no-wait

# After approving in the browser, collect the session (waits up to 70 seconds)
keploy login --finish
```

- Add `--json` to both commands (`keploy login --no-wait --json` and `keploy login --finish --json`) to emit a single JSON `NEXT` block on stdout for agents and scripts.
- Re-running `keploy login --no-wait` shows the still-waiting code again. Pass `--new` (`keploy login --no-wait --new`) to discard the waiting sign-in and start a new code.

#### Fresh sign-in for sensitive actions

Some actions require a recent sign-in (such as creating API keys or service accounts, or changing members and roles). Pass `--fresh` to force a new browser sign-in even when you are already signed in:

```bash
keploy login --fresh
```

`--fresh` also works with `--no-wait`. It is refused while an API key is configured (`KEPLOY_API_KEY` or `~/.keploy/cred.yaml`), because every Keploy command presents an API key before a browser session and an API key can never satisfy a recent-sign-in check. Unset `KEPLOY_API_KEY` or run `keploy logout` first.

#### Inspect your current login state

Check which API key (last 4 characters only) and `k8s-proxy` URL Keploy will use here — and where each comes from (flag, environment variable, `keploy.yml`, or `~/.keploy`) — without signing in:

```bash
keploy login --show
```

</TabItem>
<TabItem value="manual" label="Manual Login">

If you prefer to enter a Keploy API key interactively in the terminal instead of opening a browser:

```bash
keploy login --manual-login
```

When prompted, paste a personal access token. To create one, see [Create a personal access token](#create-a-personal-access-token).

Once your API key is verified, you will see:

```output
API key verified successfully!
You are on the Keploy <plan> plan.
```

</TabItem>
<TabItem value="apikey" label="CI/CD & Service Account Keys">

#### Recommended: Create a scoped CI service-account key

For CI/CD pipelines, create a least-privilege service-account key scoped to **one app** and **one role**, instead of using a personal API key. To replay your tests in CI the role is `MOCK_READER`: it can read recorded mocks and upload replay reports, and it can't record. The [CLI reference](/docs/running-keploy/cli-commands/#service-account) lists the other roles.

Run `keploy service-account key create` in your project folder (where `keploy.yml` sets `mock.appId`, or pass `--app <app-id>`):

```bash
# Save directly as a GitHub Actions repository secret via the GitHub CLI (gh)
keploy service-account key create --role MOCK_READER --to-gh-secret KEPLOY_API_KEY

# Or write to a new owner-only (mode 0600) file for GitLab CI, Jenkins, or other CI systems
keploy service-account key create --role MOCK_READER --to-file ~/keploy-ci.key
```

Keploy opens a browser approval page naming the key, app, and role, and asks for a fresh sign-in. **Only an admin of the app's organization can approve it.** The key is written directly to the GitHub secret or `0600` file, is never printed unless you pass `--print-key`, and never reads or overwrites your saved `keploy login` session.

See [`keploy service-account` in CLI Commands](/docs/running-keploy/cli-commands/#service-account) for all roles, flags, agent split-flow (`--no-wait --json` / `--finish --json`), and failure recovery, or [Run the replay in CI](/docs/universal-mocker/guides/ci/) for complete CI workflows.

#### Using `KEPLOY_API_KEY` or `--api-key`

In CI jobs, expose your service-account key (or API key) as `KEPLOY_API_KEY`:

```bash
export KEPLOY_API_KEY=API_KEY
```

Replace `API_KEY` with your Keploy API key.

Or verify and save an API key to `~/.keploy/cred.yaml` for subsequent commands:

```bash
keploy login --api-key API_KEY
```

(To override `KEPLOY_API_KEY` for a single non-login command without saving it, pass `--api-key API_KEY` to that command instead.)

#### Self-hosted Keploy

If your company runs Keploy self-hosted (Enterprise), you sign in through your own k8s-proxy. See [Point the CLI at it](/docs/traffic-replay/connect-cluster/self-hosted/#point-the-cli-at-it).

#### Personal access token

To use a personal access token instead of a service-account key, see [Create a personal access token](#create-a-personal-access-token).

Once your API key is verified, you will see:

```output
API key verified successfully!
You are on the Keploy <plan> plan.
```

</TabItem>
</Tabs>

</details>

### Create a personal access token

1. Sign in to [app.keploy.io](https://app.keploy.io)
2. Click on your **user profile** at the bottom left
3. Go to **Account Settings**
4. In the sidebar, select **API Keys**
5. Click **Generate new token**
6. Fill in the details:
   - **Token name** — give it a recognizable name
   - **Scopes** — select the access level you need:
     - **Read** — read-only access to resources
     - **Write** — read and write access
     - **Admin** — full administrative access
   - **Expiration** — default is 90 days
7. Click **Generate token**
8. **Copy the token immediately**: it is not shown again. Personal access tokens start with `kep_`. Keploy refuses API keys in the older format: if a command warns that your key "is no longer supported", create a new token and replace the old one.

To explore what's available on each plan, see [keploy.io/pricing](https://keploy.io/pricing).

<TestSuite>

## 3. Record your tests' calls {#record-tests}

With your dependencies running, run your test command under `keploy mock record`:

```bash
keploy mock record --local -c "TEST_COMMAND"
```

Replace `TEST_COMMAND` with the command that runs your tests, such as `pytest` or `go test -count=1 ./...`. For Go, keep `-count=1`: without it, `go test` can reuse a cached result, so the tests don't run and there are no calls to record. On macOS, start the test runner itself rather than through a launcher such as `npm test`. Your tests run against the real dependencies, and Keploy saves each call they make and its answer.

`--local` keeps the recording in your repository, in `keploy/default/mocks.yaml`, and needs no Keploy account. Without it, Keploy keeps the recording in Keploy Cloud and asks you to sign in with `keploy login`. [How it works](/docs/universal-mocker/how-it-works/) explains the two paths.

## 4. Replay with the dependencies off {#replay-tests}

Stop the dependencies your tests call, then run the same command under `keploy mock replay`:

```bash
keploy mock replay --local -c "TEST_COMMAND"
```

Your tests run again, and Keploy answers each call from the recording. Keploy passes on your test runner's exit code, so the result reads the same as before. With the open-source `keploy`, Redis must stay up.

A call that has no match in the recording gets an error, and the replay names it. If a new test made that call on purpose, start that dependency and add the call to the recording:

```bash
keploy mock replay --local -c "TEST_COMMAND" --on-miss record
```

Then stop the dependency and replay again. [On-miss policy](/docs/universal-mocker/mock-your-tests/#on-miss-policy) lists the other choices.

## 5. Commit the recording {#commit-tests}

Commit `keploy.yml` and the `keploy/` folder with your code. `keploy/.gitignore` keeps the run files from this machine's last replay out of git. Anyone who clones the project can now run `keploy mock replay --local -c "TEST_COMMAND"` with the dependencies off, and so can CI: see [Run in CI](/docs/universal-mocker/guides/ci/).

</TestSuite>

<RunningApp>

## 3. Record your app {#record}

<a id="capturing-testcases"></a>

From your project's folder, pass the command that starts your app, exactly as you run it yourself.

<Tabs groupId="run-where">
<TabItem value="native" label="On your machine" default>

```bash
keploy record -c "CMD_TO_RUN_APP"
```

For example:

```bash
go build -o app . && keploy record -c "./app"   # Go: build first, then record the binary
keploy record -c "node server.js"             # Node.js
keploy record -c ".venv/bin/python app.py"    # Python, from a virtualenv
keploy record -c "java -jar target/app.jar"   # Java
```

- **Windows (PowerShell):** the same command, such as `keploy record -c ".\app.exe"` for a built Go app. Keploy starts your app through `cmd.exe`.
- **WSL and Lima:** run it inside the Linux shell, exactly as on Linux.

</TabItem>
<TabItem value="docker" label="In Docker">

Pass your `docker run` command, with the container on `keploy-network`, and name the container:

```bash
keploy record -c "docker run -p 8080:8080 --name orders --network keploy-network orders:latest" --container-name orders
```

With Docker Compose, pass `docker compose up` and name your app's container (its `container_name`):

```bash
keploy record -c "docker compose up" --container-name orders
```

With Podman, use the commands in the **Podman** tab of [1. Install Keploy](#install).

</TabItem>
</Tabs>

Keploy starts your app. Send it the requests you want as tests, with `curl`, Postman, your frontend or a script. Then stop with **Ctrl+C**, or pass `--record-timer 2m` to stop after two minutes.

While it records, Keploy logs each request it captures:

```output
INFO  Keploy agent is ready to record test cases and mocks.
INFO  🟠 Keploy has captured test cases for the user's application.
```

Right after it stops, `keploy record` **replays what it just recorded**, with the mocks, to check each test and learn which fields change from run to run, such as timestamps. It ends with a summary:

```output
  COMPLETE TESTRUN SUMMARY.
	Total tests: 4
	Total test passed: 4
	Total test failed: 0
```

Skip that check with `--disableAutoReplay`. Keploy saved each request and its response as a test in `keploy/test-set-0/tests/`, and the calls your app made to answer them as mocks in `keploy/test-set-0/mocks.yaml`. It also wrote a `keploy.yml` with your app's name and command.

<details>
<summary>On macOS: pass the app's real executable</summary>

- **Go:** build first, then pass the binary: `go build -o app . && keploy record -c "./app"`. A `go run .` command records, but the replay right after it stops with _"the application exited before it accepted a connection"_.
- **Java:** use your JDK's own `java`, for example `keploy record -c "${JAVA_HOME:-$(/usr/libexec/java_home)}/bin/java -jar target/app.jar"`. Apple's `/usr/bin/java` records nothing.
- **Python:** use a Homebrew, uv or virtualenv Python, not Apple's `/usr/bin/python3`.
- If Keploy warns that it "was never loaded into your application", your command went through a launcher (a wrapper script, `make`, sometimes `npm start`). Run the app's real executable instead.

</details>

<details>
<summary>No app to try it on?</summary>

Use Keploy's sample Go app, which calls the public PokéAPI:

```bash
git clone --depth 1 https://github.com/keploy/samples-go.git
cd samples-go/http-pokeapi
rm -rf keploy keploy.yml   # remove the shipped recordings
go build -o app .
keploy record -c "./app"
```

In a second terminal, send it a few requests, then press Ctrl+C in the first:

```bash
curl http://localhost:8080/api/locations
curl http://localhost:8080/api/pokemon/pikachu
```

</details>

## 4. Replay the tests {#replay}

<a id="running-testcases"></a>

<Tabs groupId="run-where">
<TabItem value="native" label="On your machine" default>

```bash
keploy test -c "CMD_TO_RUN_APP" --delay 10
```

</TabItem>
<TabItem value="docker" label="In Docker">

```bash
keploy test -c "docker run -p 8080:8080 --name orders --network keploy-network orders:latest" --container-name orders --delay 20
```

</TabItem>
</Tabs>

Keploy starts your app, waits `--delay` seconds for it to come up, sends each recorded request and compares the response with the recorded one. Every call your app makes is answered from the mocks, so its database and the services it calls don't need to run.

```output
  COMPLETE TESTRUN SUMMARY.
	Total tests: 4
	Total test passed: 4
	Total test failed: 0

  View test report at: https://app.keploy.io/tr/<report-id>
```

- `--health-url http://localhost:8080/health` waits until that URL answers with a 2xx, instead of a fixed delay.
- `-t test-set-0` replays one test set.

## 5. Commit and run in CI {#commit}

<a id="ci"></a>

Commit `keploy.yml` and the `keploy/` folder with your code, so your teammates and your CI replay the same tests:

```text
keploy.yml
keploy/.gitignore
keploy/test-set-0/config.yaml
keploy/test-set-0/mappings.yaml
keploy/test-set-0/tests/*.yaml
```

The `.gitignore` Keploy wrote keeps `keploy/reports/` and each `mocks.yaml` out of git: when a replay passes, Keploy uploads the test set's mocks to your Keploy account and pins them by hash in its `config.yaml`, so CI downloads exactly those mocks.

Then replay on every pull request: see [Run Keploy in CI](/docs/ci-cd/overview/).

</RunningApp>

## Keploy Cloud or self-hosted {#cloud-or-self-hosted}

Choose where your tests, mocks and reports are kept. The commands you run to record and replay are the same either way.

<Tabs groupId="deployment">
<TabItem value="saas" label="Keploy Cloud" default>

The default. `keploy login` signs you in at [app.keploy.io](https://app.keploy.io), and Keploy keeps your mocks and reports in Keploy Cloud:

- When a replay passes a test set, Keploy uploads its mocks to your account and pins them by hash in the set's `config.yaml`, so they stay out of git.
- A `keploy test` on another machine downloads the pinned mocks, so it must be signed in to the same Keploy organization; in CI, with `KEPLOY_API_KEY`.

Nothing else to set up.

</TabItem>
<TabItem value="self-hosted" label="Self-hosted (Enterprise)">

On the Enterprise plan, Keploy's k8s-proxy keeps your tests, mocks and reports in your own database (MongoDB or MySQL) and object storage. The CLI then talks to your proxy instead of Keploy Cloud. The proxy still sends its configured API server (`keploy.apiServerUrl`, `https://api.keploy.io` by default or your own self-hosted API server) its sign-in, its heartbeats, usage metering for each recording and replay (namespace, deployment, pod and node names, test and mock counts, resource use, and recorded endpoint paths without bodies), and a daily bug summary: see [What still goes to the configured API server](/docs/traffic-replay/connect-cluster/self-hosted/).

1. Install k8s-proxy as self-hosted: see [Self-hosted](/docs/traffic-replay/connect-cluster/self-hosted/).
2. Sign the CLI in through the proxy: see [Point the CLI at it](/docs/traffic-replay/connect-cluster/self-hosted/#point-the-cli-at-it).

To set up the plan, see [Get started on the Enterprise plan](/docs/keploy-cloud/cloud-installation/).

</TabItem>
</Tabs>

## Next step

<TestSuite>

Your tests now run with their dependencies off. Next:

- [Run the replay in CI](/docs/universal-mocker/guides/ci/): replay on every pull request.
- [Prove each test offline](/docs/universal-mocker/mock-your-tests/#proven): have Keploy replay each test on its own before it keeps the recording.
- [Share recordings with your team](/docs/universal-mocker/guides/branches-and-prs/): keep them in Keploy Cloud, on a Keploy branch per git branch.

</TestSuite>

<RunningApp>

You now have tests recorded from your running app. Replay them on every pull request:

<CardGrid cols={1}>
  <Card title="Run Keploy in CI" href="/docs/ci-cd/overview/">
    GitHub Actions, GitLab CI or Jenkins.
  </Card>
</CardGrid>

</RunningApp>

## Upgrade, pin a version, or uninstall

**Upgrade.** Keploy updates itself: before a command starts, it checks for a newer release (at most once an hour), verifies its checksum and installs it. To update now, run `keploy update`. To stay on one version, for example in CI, set `KEPLOY_DISABLE_AUTO_UPDATE=1`. See [Automatic updates](/docs/running-keploy/cli-commands/#automatic-updates).

**Install a specific version** (Linux and macOS), then turn off automatic updates so it stays there:

```bash
curl -fsSL https://keploy.io/install.sh | bash -s -- -v v3.9.19
export KEPLOY_DISABLE_AUTO_UPDATE=1
```

**Uninstall.**

- Linux and macOS, installed for your user: `rm -rf ~/.keploy`, then delete the `export PATH="$HOME/.keploy/bin:$PATH"` line from `~/.zshrc` or `~/.bashrc`. This also removes your saved sign-in.
- Linux, installed as root: `sudo rm /usr/local/bin/keploy`.
- Homebrew: `brew uninstall keploy`.
- Windows: delete `%LOCALAPPDATA%\.keploy` and remove `%LOCALAPPDATA%\.keploy\bin` from your user `PATH`.
- If you ran `keploy mcp-install` or `keploy skill install`, remove Keploy from your AI agents' MCP settings and skills folders too.

## Troubleshooting

| Problem                                              | Fix                                                                                                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `keploy: command not found` right after installing   | Open a new terminal, or run `export PATH="$HOME/.keploy/bin:$PATH"`.                                                                                                     |
| The one-liner fails in fish or another shell         | Use the two-step install under **What the install script does**, or `curl -fsSL https://keploy.io/install.sh \| bash`.                                                   |
| "Keploy does not support Intel Macs"                 | You ran the open-source installer (`--oss`), which has no Intel build. Run the default install command: it supports Intel Macs from Keploy 3.9.23, on macOS 13 or later. |
| A warning says your API key "is no longer supported" | Create a [personal access token](#create-a-personal-access-token) (starts with `kep_`) and sign in again.                                                                |
| `sudo keploy` says command not found                 | Keploy asks for `sudo` itself when it needs it. To run it as root yourself: `sudo -E env PATH="$PATH" keploy`.                                                           |
| Anything else                                        | See the [Troubleshooting guide](/docs/keploy-explained/common-errors/) or ask in [Slack](https://keploy.io/slack).                                                       |

## Related

- [Mock your tests](/docs/universal-mocker/mock-your-tests/): record and replay the calls your test suite makes.
- [Installing Keploy on Linux](/docs/installation/linux-installation/).
- [Installing Keploy on macOS](/docs/installation/macos-installation/): natively (Apple Silicon and Intel) or with Docker.
- [Installing Keploy on Windows](/docs/installation/windows-installation/): native on x86-64, or WSL/Docker.
- [Keploy CLI Commands](/docs/running-keploy/cli-commands/): every command and flag.
- [Keploy configuration file](/docs/running-keploy/configuration-file/): options for `keploy.yml`.
- [Keploy Go SDK: install and merge test coverage](/docs/server/sdk-installation/go/): set up a language SDK.
