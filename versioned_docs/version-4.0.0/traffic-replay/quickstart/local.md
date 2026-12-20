---
id: local
title: Local quickstart
sidebar_label: Local
pagination_label: Local quickstart
pagination_next: installation/linux-installation
description: Install the Keploy CLI on Linux, macOS, or Windows, record a running app's API traffic as tests with mocks, and replay them offline, in about 10 minutes.
keywords:
  - keploy quickstart
  - local traffic replay
  - keploy record
  - keploy test
  - linux
  - macos
  - windows
---

import Tabs from "@theme/Tabs";
import TabItem from "@theme/TabItem";

This guide installs the Keploy CLI on your machine, records a running app's incoming requests and outgoing dependency calls, and replays those tests offline with every database and external API mocked. Use it to try Traffic Replay locally on Linux, macOS, or Windows without a Kubernetes cluster. Running in Kubernetes? See the [Kubernetes quickstart](/traffic-replay/quickstart/kubernetes/). New to Traffic Replay? [Learn how it works](/traffic-replay/overview/) first.

<QuickstartSummary
time="About 10 minutes"
needs={<>A free Keploy account, an app you can start from the command line (or one of the <a href="/docs/quickstart/quickstart-filter/">sample apps</a>), and Linux (kernel 5.10 or later), macOS 13 or later (Apple silicon or Intel), or Windows 10 (1809+)/11/Server 2019+ on x64. Need a security review first? See <a href="/docs/traffic-replay/security/">Security and data</a>.</>}
done={<><code>keploy record</code> saves tests and mocks under <code>keploy/test-set-0/</code>, and <code>keploy test</code> passes with your dependencies stopped, printing a summary such as <code>Total tests: 2, Total test passed: 2, Total test failed: 0</code>.</>}
/>

<AgentPrompt>

I want to install the Keploy CLI on this machine, record my running app's incoming requests and outgoing dependency calls as tests with mocks using `keploy record`, and replay them offline using `keploy test`. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: my OS and architecture, `keploy --version`, the command that starts my app (CMD_TO_RUN_APP), and the dependencies it calls. If Keploy is missing, install it using the method for my OS (Linux or macOS 13+: `https://keploy.io/install.sh`; Windows x64: native PowerShell install from https://keploy.io/docs/installation/windows-installation.md) and tell me what you installed.
2. Sign me in with `keploy login`. With no browser here, run `keploy login --no-wait`, give me the link and code, and run `keploy login --finish` once I approve (in CI set `KEPLOY_API_KEY`).
3. Confirm CMD_TO_RUN_APP with me. For Go apps, build the binary first (`go build -o app .`) and record `./app` instead of `go run`. On macOS, use the real executable (for example `./app`, `node server.js`, `.venv/bin/python app.py`, or my JDK's `java`) rather than a launcher such as `npm start` or Apple's `/usr/bin/python3`. On Windows, run from an ordinary PowerShell window (no Administrator needed).
4. Start recording with `keploy record -c "CMD_TO_RUN_APP"`. Ask me whether to send requests myself or have you call specific endpoints. Confirm Keploy logs captured test cases under `keploy/test-set-0/`.
5. Stop recording cleanly with Ctrl+C (Keploy automatically replays the recording once to learn dynamic noise fields and prints a `TESTRUN SUMMARY`), then inspect `keploy/test-set-0/tests/` and `keploy/test-set-0/mocks.yaml`.
6. Ask me before stopping any local database or dependency. With dependencies stopped (or unreachable), run `keploy test -c "CMD_TO_RUN_APP" --delay 10` and show me the `TESTRUN SUMMARY`.
7. Check it worked: all recorded tests pass with `Total test failed: 0`. If any test fails, show me the diff and whether a dynamic field needs to be marked as noise.
8. Tell me what you did and what changed, then offer the next steps: platform-specific guides (Linux, macOS, or Windows HTTPS at https://keploy.io/docs/traffic-replay/run-locally/windows.md), running in CI (https://keploy.io/docs/ci-cd/overview.md), or recording live cluster traffic on Kubernetes (https://keploy.io/docs/traffic-replay/quickstart/kubernetes.md).

Stop and ask me before you install anything, stop my services, send requests to my app, or modify files. When sign-in or `sudo` needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

<Steps>

### Install the Keploy CLI

<Tabs groupId="os">
<TabItem value="linux" label="Linux" default>

```bash
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
keploy --version
```

Keploy uses eBPF on Linux (kernel 5.10 or later) and prompts for `sudo` itself when recording or replaying. See [Linux installation](/installation/linux-installation/) for prerequisites, or open [Install Keploy](/server/install/#install) and select the **Docker** tab for containerized apps.

</TabItem>
<TabItem value="macos" label="macOS">

```bash
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
keploy --version
```

Runs natively on macOS 13 or later (Apple silicon, and Intel Macs from CLI 3.9.23) in user space with no `sudo`, Lima, or Docker required. On Apple silicon, `brew install keploy/tap/keploy` also works. See [macOS installation](/installation/macos-installation/) for Lima and Docker alternatives.

</TabItem>
<TabItem value="windows" label="Windows">

Follow [Install Keploy natively on Windows](/installation/windows-installation/#option-1-run-keploy-natively) in an ordinary PowerShell window (no Administrator, no WSL, and no Docker required on Windows 10 1809+, Windows 11, or Windows Server 2019+ x64). Then open a new terminal and verify:

```powershell
keploy --version
```

On Windows on Arm, use [WSL](/installation/windows-installation/#option-2-install-keploy-with-wsl). For containerized apps, use [Docker](/installation/windows-installation/#option-3-install-keploy-with-docker).

</TabItem>
</Tabs>

### Sign in

```bash
keploy login
```

`keploy record` and `keploy test` require a free Keploy account. `keploy login` opens your browser at [app.keploy.io](https://app.keploy.io) and caches the session locally.

- **Headless or SSH shell:** run with `--manual-login` and paste an API key from the Keploy Console.
- **CI or non-interactive runs:** set `KEPLOY_API_KEY` (or pass `--api-key`).

### Record your app

Start your app's real dependencies (databases, caches, queues, or downstream APIs), then launch your app through `keploy record`:

<Tabs groupId="os">
<TabItem value="linux" label="Linux" default>

```bash
keploy record -c "<your app command>"
```

Examples for common runtimes (build Go binaries first rather than passing `go run`):

```bash
go build -o app . && keploy record -c "./app"    # Go
keploy record -c "node server.js"                # Node.js
keploy record -c "python3 app.py"                # Python
keploy record -c "java -jar target/app.jar"      # Java
```

Keploy asks for `sudo` automatically to attach eBPF probes. To record incoming HTTPS on Linux, add `--low-latency`.

</TabItem>
<TabItem value="macos" label="macOS">

```bash
keploy record -c "<your app command>"
```

Pass the app's real executable rather than a wrapper script or launcher such as `npm start`, build Go binaries first instead of `go run`, and use your own Python or JDK rather than Apple's `/usr/bin/python3` or `/usr/bin/java`:

```bash
go build -o app . && keploy record -c "./app"                                      # Go
keploy record -c "node server.js"                                                  # Node.js
keploy record -c ".venv/bin/python app.py"                                         # Python
keploy record -c "${JAVA_HOME:-$(/usr/libexec/java_home)}/bin/java -jar target/app.jar"  # Java
```

</TabItem>
<TabItem value="windows" label="Windows">

```powershell
keploy record -c "<your app command>"
```

Examples for common runtimes in an ordinary PowerShell window:

```powershell
keploy record -c "java -jar target\orders.jar"           # Java (HTTP & passive HTTPS)
keploy record -c "dotnet bin\Release\net8.0\Orders.dll"  # .NET (HTTP & passive HTTPS)
keploy record -c ".\app.exe"                             # Go (built binary)
keploy record -c "node server.js"                        # Node.js
keploy record -c "python app.py"                         # Python
```

For Java (Java 8+) and .NET apps serving HTTPS on Windows, Keploy 3.13.1+ records both incoming and outgoing HTTPS passively without a proxy or certificate installation — see the [Windows guide](/traffic-replay/run-locally/windows/).

</TabItem>
</Tabs>

While the app is running, send a few requests to its endpoints using `curl`, your browser, or Postman. Keploy names each test case from its HTTP method and path and logs it as it is captured:

```text
🟠 Keploy has captured test cases for the user's application.  {..., "testcase name": "post-orders-1"}
🟠 Keploy has captured test cases for the user's application.  {..., "testcase name": "get-orders-by-id-1"}
```

### Stop and inspect the recording

Press **Ctrl+C** in the recording terminal to stop your app cleanly. By default, Keploy immediately runs an automatic replay pass to learn dynamic noise fields (such as timestamps and generated IDs) and prints a `TESTRUN SUMMARY` (pass `--disableAutoReplay` to `keploy record` only if you want to skip that automatic pass). Keploy writes the recorded tests and dependency mocks to a `keploy/` folder:

```text
keploy/test-set-0/
    tests/post-orders-1.yaml        recorded incoming request and response
    tests/get-orders-by-id-1.yaml
    mocks.yaml                      recorded database, queue, and API calls
```

### Replay the tests offline

Stop your local databases or external services (or leave them turned off), then replay the recorded test suite against your app:

```bash
keploy test -c "<your app command>" --delay 10
```

Keploy starts your app, sends the recorded requests, serves every outgoing dependency call from `mocks.yaml`, and compares the responses:

```text
Testrun passed for testcase with id: "post-orders-1"
Testrun passed for testcase with id: "get-orders-by-id-1"
 <=========================================>
  TESTRUN SUMMARY. For test-set: "test-set-0"
        Total tests:        2
        Total test passed:  2
        Total test failed:  0
```

</Steps>

## Next step

Pick where to go next based on your platform and workflow:

<CardGrid cols={2}>
  <Card title="Windows (Java & .NET HTTPS)" href="/traffic-replay/run-locally/windows/">
    Full passive HTTPS walkthroughs on native Windows with zero certificates installed.
  </Card>
  <Card title="Sample apps" href="/quickstart/quickstart-filter/">
    Try local record and replay on ready-to-run Java, Go, Python, Node.js, and C# samples.
  </Card>
  <Card title="Run in CI" href="/ci-cd/overview/">
    Add local Keploy test runs to GitHub Actions, GitLab CI, or Jenkins.
  </Card>
  <Card title="Record a Kubernetes cluster" href="/traffic-replay/quickstart/kubernetes/">
    Capture live staging or production traffic with k8s-proxy and replay it on every pull request with <code>keploy cloud replay</code>.
  </Card>
</CardGrid>

Already have an existing unit or integration test suite (`go test`, `pytest`, Jest, JUnit, Playwright) that you want to run offline without dependencies? Use [Universal Mocker](/universal-mocker/overview/).
