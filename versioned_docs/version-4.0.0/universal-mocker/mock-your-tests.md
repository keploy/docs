---
id: mock-your-tests
title: Mock Your Own Tests (pytest, go test, jest)
sidebar_label: Mock your tests
description: Use Keploy as a language-agnostic mocking and service virtualization tool for your existing test suite — record the real dependency calls your tests make, then replay them so the suite runs without the real dependencies.
tags:
  - mocks
  - mocking
  - pytest
  - go test
  - jest
keywords:
  - keploy mock
  - mock record
  - mock replay
  - vcr
  - dependency mocking
  - service virtualization
---

# Mock Your Own Tests

`keploy mock` lets you use Keploy as a **mocking framework for your existing test
suite** — pytest, `go test`, jest/playwright, or any command that makes network
calls. It is a language-agnostic VCR / WireMock that works at the network layer,
so your test code needs **no SDK and no changes**. That holds for the commands
below. To have Keploy prove each test on its own with `KEPLOY_PROVEN=1`, your
test framework also tells Keploy where each test starts and ends, through a small
integration: see [Prove each test offline](#proven).
The recorded mocks act as virtual services for your dependencies, which makes this a lightweight form of [service virtualization](https://keploy.io/blog/community/service-virtualization).

- `keploy mock record -c "<your test command>"` runs your tests and captures the
  real outgoing dependency calls (HTTP, MySQL, …) into a named **mock set**.
- `keploy mock replay -c "<your test command>"` runs your tests again with those
  calls served from the mock set, so the real dependencies can be **offline**.

:::note Redis must be running with the open-source Keploy

The open-source `keploy` (for example, installed with `--oss`) neither records nor mocks Redis: it passes your tests' Redis calls through to the real Redis server in `keploy mock record` and in `keploy mock replay`, so any Redis server your tests use must be running and reachable during the replay too. [Keploy Enterprise](/docs/keploy-cloud/cloud-installation/), which the [install script](/docs/server/install/) installs by default, records and mocks Redis. With `--local`, which keeps the recording on your machine, it needs no account: the [Docker Compose quickstart](/docs/universal-mocker/quickstarts/docker-compose/) records and replays Redis that way. To keep recordings in Keploy Cloud, a free account is enough; free-tier runs are subject to a usage allowance. See [Redis Support](/docs/dependencies/redis/).

:::

Keploy propagates your test runner's **exit code**, so it drops straight into CI.

Using VS Code? The [Keploy VS Code extension](/docs/universal-mocker/vscode/)
installs the CLI, signs you in and hands the setup to your coding agent, which
runs these commands. Its
[troubleshooting table](/docs/universal-mocker/vscode/troubleshooting/)
explains the messages it shows.

<AgentPrompt>

I want my existing test suite to run with its databases, queues and APIs switched off, using Keploy's `keploy mock`. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: run `keploy --version`, check my OS (Linux needs `sudo` for Keploy's agent; macOS 13 or later; Windows 10 version 1809 or later, Windows 11, or Windows Server 2019 or later on x64 with Keploy 3.13.0 or later), find my test command (TEST_COMMAND) and the dependencies my tests call, and whether they run in Docker. On macOS, use the test runner itself, not a launcher such as `npm test`, and not Apple's `/usr/bin/python3`. If Keploy is missing, install it as the page's Installation link shows and tell me what you installed.
2. Ask me only what you can't find out yourself, and explain each choice in one line: keep recordings in my repo with `--local` (no sign-in), or in Keploy Cloud (the default, after `keploy login`); a named set with `--name SET_NAME`; and whether I want each test proven offline with `KEPLOY_PROVEN=1`.
3. With my dependencies up, record with `keploy mock record -c "TEST_COMMAND"` (plus `--local` if I chose it) and check that the mocks were written (`keploy/default/mocks.yaml` with `--local`).
4. With the dependencies off (ask me before you stop any), replay with `keploy mock replay -c "TEST_COMMAND"` with the same flags, and show me what passed and failed. With the open-source `keploy`, Redis must stay up.
5. If a call missed its mock, name it. If the new call is expected, start that dependency and replay with `--on-miss record` to append it, then replay again with it off.
6. If I chose `KEPLOY_PROVEN=1`: add my framework's integration (`github.com/keploy/go-sdk/v3` with `defer keploytest.T(t)()` for Go, `@keploy/playwright` for Playwright), set `mock.command` in `keploy.yml`, run `keploy app create` unless I keep recordings local, set `KEPLOY_PROVEN=1` in the environment, record with `keploy mock record --lock keploy.lock`, and follow the `NEXT` block `keploy mock status` prints until the replay is green.
7. Check it worked: with the dependencies off, the replay's `mock replay summary` shows no missed call and my tests pass, or with `KEPLOY_PROVEN=1` it ends with `VERDICT  passed`.
8. Tell me what you did and what changed, and what to commit (`keploy/` for local recordings, or `keploy.yml` and `keploy.lock`), then offer the next step: running the replay in CI (https://keploy.io/docs/universal-mocker/guides/ci.md).

Stop and ask me before you sign in to Keploy, create a Keploy app, stop my services, or commit. When sign-in or `sudo` needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## Quick start

```bash
# 1. Record the dependency calls your tests make (real dependencies must be up)
keploy mock record -c "pytest"

# 2. Replay — your tests run against the mocks, so the dependencies can now be
#    down (with the open-source keploy, Redis must stay up)
keploy mock replay -c "pytest"
```

The mocks are written to `keploy/default/mocks.yaml`. Commit them like a VCR
cassette. Re-recording overwrites the set **in place**, so a "re-record on merge
to main" job produces a clean, reviewable diff.

```bash
# go test (-count=1 runs the tests instead of reusing a cached result)
keploy mock record -c "go test -count=1 ./..."
keploy mock replay -c "go test -count=1 ./..."

# a named set (e.g. per service)
keploy mock record -c "npm test" --name orders
keploy mock replay -c "npm test" --name orders
```

## On-miss policy

When an outgoing call matches no recorded mock, `--on-miss` decides what happens:

| `--on-miss`      | Behaviour                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `fail` (default) | The call gets an error, and the replay names it. By default, the run fails when a test fails on that error, or with `--strict`. |
| `passthrough`    | The call goes to the **real** dependency; nothing is persisted.                                                                 |
| `record`         | The call goes to the real dependency **and is appended** to the set (VCR "new episodes") — incremental refresh.                 |

```bash
# A new test hit a new endpoint? Capture just that call and keep it:
keploy mock replay -c "pytest" --on-miss record
```

Add `--strict` to fail the run if a call **missed** its recorded mock (a dependency
contract drifted), even when the tests themselves passed. A DNS lookup with no
recorded mock (Keploy answers it itself), or a connection whose client sent
nothing, does not fail it by itself.

## Prove each test offline (`KEPLOY_PROVEN=1`) {#proven}

With `KEPLOY_PROVEN=1` in its environment, `keploy mock record` does more than
save the calls. After it records your suite against the real dependencies, it
replays every test with the dependencies off, twice: once to learn which values
change from run to run, and once the way CI will run it. A test that replays is
kept. A test that doesn't is skipped from then on, with Keploy's reason and what
to do about it. `keploy mock replay` with the same switch runs the kept tests,
each against its own recording, so a green replay means every test it ran passed
with no real dependency behind it.

### Requirements {#proven-requirements}

- **Linux, macOS (Apple Silicon, and Intel from Keploy 3.9.23), or Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on x64.** On Linux,
  Keploy's agent runs as root, so Keploy starts it with `sudo` unless you run
  Keploy as root. Where nobody can type a password, such as a CI runner, that
  `sudo` must work without one, as it does on GitHub-hosted runners. macOS needs
  no `sudo`, and Windows needs no administrator. On Windows, use Keploy 3.13.0
  or later for full live output, clean Ctrl+C shutdown, and multi-runtime test
  suites.
- **A test command Keploy runs directly.** In this release, Keploy refuses a
  Docker command or `--from-container` under the switch, and says so.
- **The integration for your test framework.** Each test tells Keploy where it
  starts and ends, so Keploy can judge it, skip it, or fail it on its own:
  - **Go:** add [`github.com/keploy/go-sdk/v3`](https://pkg.go.dev/github.com/keploy/go-sdk/v3/keploytest)
    and make `defer keploytest.T(t)()` the first statement of every top-level
    test (`keploytest.TP` for a test that calls `Parallel`). Run the suite with
    `go test -p 1 -json ./...`. Without Keploy, the line does nothing.
  - **Playwright:** add [`@keploy/playwright`](https://www.npmjs.com/package/@keploy/playwright)
    and run with `--workers=1 --retries=0`.
  - **Any other framework:** the test process makes the calls itself, as
    [Per-test scoping](#per-test-scoping-optional) describes.
  - **Without the switch,** `keploy mock record` and `keploy mock replay` need
    no integration. A suite that uses `keploytest` or `@keploy/playwright` then
    fails its tests with a line that says to set `KEPLOY_PROVEN=1`.
- **`mock.command` in `keploy.yml`.** It's the command CI runs your tests with.
  Under the switch, `keploy mock record` and `keploy mock replay` run it when you
  don't pass `-c`:

  ```yaml
  mock:
    command: go test -p 1 -json ./...
  ```

- **A Keploy account,** unless you keep the recordings in the repository (below).
  Sign in with `keploy login`. `keploy app create` creates the Keploy app for the
  repository and saves its id as `mock.appId` in `keploy.yml`.

### Record and judge {#proven-record}

```bash
export KEPLOY_PROVEN=1
keploy mock record --lock keploy.lock
```

The first record with `--lock keploy.lock` creates `keploy.lock` beside
`keploy.yml`. The recordings go to Keploy, and `keploy.lock` pins them by their
SHA-256 hash, so every commit replays exactly the recordings it pins. Later
records and replays find `keploy.lock` by themselves.
[keploy.yml and keploy.lock](./guides/keploy-yml-and-lock.md) says what the lock
holds and how to publish a recording that a record kept.

When the record ends, it says what it decided: `QUARANTINED` with the reason for
each test it filtered, a `FIX` line for each kind of failure, `RUNS AGAIN` for a
test that replays now, and `DROPPED` for a skip that no longer applies. A test it
filters gets a `skip:` line under its entry in `keploy.lock`, which holds only
for that recording: record the test again and it runs again.

To keep the recordings in the repository instead, with no account, set
`mock.local: true` in `keploy.yml` (or pass `--local`). The record then writes
`keploy/<set>/` and no `keploy.lock`, and a test it filters is listed in
`keploy/<set>/verdicts.yaml`.

Then run:

```bash
keploy mock status
```

It reads the repository and prints a `NEXT` block: where things stand, the
command to run next, and what to do around it. Follow it until the replay is
green.

### Commit and run in CI {#proven-ci}

Commit `keploy.yml` and `keploy.lock`. With `mock.local: true`, commit
`keploy/` instead, keeping `keploy/.gitignore` as Keploy wrote it.

In CI, the job installs Keploy and runs the same replay, with no database or
service running: every call is answered from the recordings.
[Run the replay in CI](./guides/ci.md) shows the GitHub Actions workflow, the
read-only CI key it needs, caching the recordings, what fails the job, and
other CI systems.

### Share with your team {#proven-team}

An admin of your Keploy organization adds each teammate in
[app.keploy.io](https://app.keploy.io/settings/users/add-user) under
**Account → Users → Add User**, with
the email they sign in with. A teammate then needs only Keploy, the test
toolchain, a sign-in, and `KEPLOY_PROVEN=1` set in their shell (`export
KEPLOY_PROVEN=1` on Linux and macOS, or `$env:KEPLOY_PROVEN = "1"` in
PowerShell):

```bash
keploy login
git clone REPOSITORY_URL
cd REPOSITORY_FOLDER
export KEPLOY_PROVEN=1        # PowerShell: $env:KEPLOY_PROVEN = "1"
keploy mock replay
```

Replace `REPOSITORY_URL` with your repository's clone URL and `REPOSITORY_FOLDER` with the folder it clones into.

The replay reads the committed `keploy.yml` and `keploy.lock`, downloads the
recordings the lock pins, and runs the suite with every dependency off. With
`mock.local: true`, the recordings come with the clone and the replay needs no
sign-in.

### Skipped tests {#proven-skips}

| Command                                          | What it does                                                                                                            |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `keploy mock explain <test>`                     | Says why a test is skipped or run: its evidence, its recorded calls, and what its last replay and judging rounds did.   |
| `keploy mock quarantine <test> --reason "<why>"` | Skips a test in CI, with your reason, until it's recorded again. `--undo` runs it again.                                |
| `keploy mock check`                              | Reads the recordings offline after a hand edit and names each mistake with its file, line and fix. Exits 1 on an error. |
| `keploy mock judge`                              | Judges the recordings again, for example after a Keploy upgrade, and drops the skips of tests that now replay.          |
| `keploy mock replay --all`                       | Also runs the skipped tests.                                                                                            |
| `keploy mock replay -- -run TestPlaceOrder`      | Runs part of the suite: what follows `--` goes to the test command.                                                     |

Each of these runs only with `KEPLOY_PROVEN=1` set. Name a Go test as `go test
-run` takes it (`TestPlaceOrder`), or as `<package dir>::<TestName>` when two
packages share the name. Commit `keploy.lock` with any change these make.

## Per-test scoping (optional)

By default a set is recorded and replayed suite-wide. For per-test isolation — so
each test gets exactly its own mocks — your test runner can mark test boundaries
through a tiny HTTP API. Keploy exports two variables into your test process: the
agent's address as **`KEPLOY_MOCK_AGENT`**, and the credential for it as
**`KEPLOY_MOCK_AGENT_TOKEN`**. Call the API at the start and end of each test,
sending the token as a bearer credential:

```
POST  {KEPLOY_MOCK_AGENT}/agent/scope/begin   {"name": "<test name>"}
POST  {KEPLOY_MOCK_AGENT}/agent/scope/end     {"name": "<test name>"}

Authorization: Bearer {KEPLOY_MOCK_AGENT_TOKEN}
```

At record time this writes a per-test `mappings.yaml`; at replay time it restricts
the served pool to that test's mocks. No scope calls ⇒ suite-level, which is still
correct. Run the tests one at a time (see below).

:::caution The token is required
The agent's API is authenticated, so a scope call without the header is rejected
with **401** and that test is not scoped. Send the header whenever
`KEPLOY_MOCK_AGENT_TOKEN` is set, and omit it when it is not, so the same glue
code keeps working against an older Keploy that does not export it — that is what
every example below does.

Watch out for the common shape `try: ... except: pass`. It hides the 401, and
per-test scoping silently falls back to suite-level while your suite still
passes. Keploy logs the rejection on its own output with the variable to set, so
check there if scoping stops taking effect after an upgrade.
:::

**Run tests one at a time.** Per-test scoping keeps tests apart only when they run one after another:
`go test -p 1 -parallel 1`, Playwright `--workers=1`, jest `--runInBand`, pytest
without `-n`. Sending the test process's PID as `pid` (Node `process.pid`, Python
`os.getpid()`) does not keep tests that run at the same time apart. At record, a
call made by any other process (a child the test starts, an app server the tests
share) goes to whichever test was open when it was made; at replay, a process the
test did not start, such as a shared app server, is served the whole recording.

Leave `pid` out of both calls, as the calls above and every example below do. A
begin without a `pid` narrows what the whole run is served to the test's mocks,
on every connection. A begin with a `pid` narrows only the connections that the
test process, or a process it started, opens while a test is open. Pooled
connections the app opened outside a test, such as a database pool it filled at
start-up or between two tests, would be served every test's mocks at replay, and
so would every connection of an app the tests share but did not start, such as
Playwright's `webServer` or a server started before the suite.

These calls are for runs without `KEPLOY_PROVEN=1`. Under it Keploy refuses them
(`422 upgrade_integration`): there a test marks its boundaries through Keploy's
scope protocol v1, which two integrations speak: go-sdk's
[`keploytest`](https://pkg.go.dev/github.com/keploy/go-sdk/v3/keploytest) for
`go test` (`go test -p 1`), and
[`@keploy/playwright`](https://www.npmjs.com/package/@keploy/playwright) for
Playwright (`--workers=1 --retries=0`). Keploy runs one test process at a time
there and refuses a second. There is no integration for other frameworks: their
test process makes the calls by hand. It claims the run
(`POST {KEPLOY_MOCK_AGENT}/agent/instance` with `{"key": "<package folder>"}`,
the folder relative to the project) before its first test, then sends
each test's begin with `"canSkip": true` and its end, never with `pid`, `at`,
`dir` or `suite`. When a begin answers `"action": "skip"`, the test process
skips that test and either sends no end for it or sends one with
`"outcome": "skipped"`. An end of a skipped test that says another outcome, or
none, means the test ran: Keploy refuses it (`409 not_open`).

**pytest** (`conftest.py`):

```python
import os, json, urllib.request, warnings, pytest

AGENT = os.environ.get("KEPLOY_MOCK_AGENT")
TOKEN = os.environ.get("KEPLOY_MOCK_AGENT_TOKEN")

def _post(path, name):
    if not AGENT:
        return
    body = {"name": name}  # run pytest without -n: see above
    headers = {"Content-Type": "application/json"}
    if TOKEN:                       # absent on an older Keploy; the call still works there
        headers["Authorization"] = "Bearer " + TOKEN
    req = urllib.request.Request(AGENT + path, data=json.dumps(body).encode(),
                                 headers=headers, method="POST")
    try:
        urllib.request.urlopen(req, timeout=3).read()
    except Exception as e:
        # Surfaced, not swallowed: a 401 here means the test simply is not
        # scoped, and silence would make that look like it worked.
        warnings.warn(f"keploy: scope call {path} failed: {e}")

@pytest.fixture(autouse=True)
def keploy_scope(request):
    _post("/agent/scope/begin", request.node.name)
    yield
    _post("/agent/scope/end", request.node.name)
```

**go test** (`TestMain` helper):

```go
func scope(path, name string) {
    agent := os.Getenv("KEPLOY_MOCK_AGENT")
    if agent == "" {
        return
    }
    // Run go test -p 1 -parallel 1: see above.
    body, _ := json.Marshal(map[string]any{"name": name})
    req, err := http.NewRequest(http.MethodPost, agent+path, bytes.NewReader(body))
    if err != nil {
        return
    }
    req.Header.Set("Content-Type", "application/json")
    // Absent on an older Keploy, which does not require it.
    if tok := os.Getenv("KEPLOY_MOCK_AGENT_TOKEN"); tok != "" {
        req.Header.Set("Authorization", "Bearer "+tok)
    }
    resp, err := http.DefaultClient.Do(req)
    if err != nil {
        log.Printf("keploy: scope call %s failed: %v", path, err)
        return
    }
    defer resp.Body.Close()
    if resp.StatusCode != http.StatusOK {
        // 401 here means this test is not scoped; do not let that pass quietly.
        log.Printf("keploy: scope call %s returned %s", path, resp.Status)
    }
}

// In each test:  scope("/agent/scope/begin", t.Name()); defer scope("/agent/scope/end", t.Name())
```

**jest / playwright** (a `beforeEach`/`afterEach` or reporter hook) makes the same
two calls with the test's name. Run jest with `--runInBand` and Playwright with
`--workers=1`:

```js
// Playwright: in a fixture or beforeEach/afterEach
const post = async (path, name) => {
  const token = process.env.KEPLOY_MOCK_AGENT_TOKEN;
  const headers = {"Content-Type": "application/json"};
  // Absent on an older Keploy, which does not require it.
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const r = await fetch(`${process.env.KEPLOY_MOCK_AGENT}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify({name}),
    });
    // A 401 means this test is not scoped — say so rather than swallow it.
    if (!r.ok) console.warn(`keploy: scope call ${path} returned ${r.status}`);
  } catch (e) {
    console.warn(`keploy: scope call ${path} failed: ${e}`);
  }
};

test.beforeEach(({}, testInfo) => post("/agent/scope/begin", testInfo.title));
test.afterEach(({}, testInfo) => post("/agent/scope/end", testInfo.title));
```

## Platforms

| Platform          | How to run                                                                                                                                                                                                                                                                                                            |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Linux**         | Native — `keploy mock record -c "pytest"` (uses eBPF; needs root).                                                                                                                                                                                                                                                    |
| **Windows** (x64) | Native: Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later, with Keploy 3.13.0 or later. Run the same command in PowerShell, Command Prompt, or the VS Code terminal with no administrator. Use [WSL](/docs/installation/windows-installation/#option-2-install-keploy-with-wsl) on Arm. |
| **macOS**         | Native — same command (Apple Silicon, and Intel Macs from Keploy 3.9.23 via the install script). Userspace interception, so no `sudo`. Without `KEPLOY_PROVEN=1`, `-c "docker compose run tests"` also works.                                                                                                         |

Natively on macOS (from Keploy 3.9.25 for Redis, Kafka, Apache Pulsar and Amazon
SQS), Keploy understands the same services as Linux: HTTP/HTTPS (HTTP/2
included), GraphQL, gRPC, PostgreSQL, MySQL, MongoDB, Redis, Kafka, Amazon
DynamoDB, Amazon SQS, Aerospike, Couchbase, Memcached, Apache HBase, Apache
Pulsar and Apache ZooKeeper. Calls to any other service are captured only as raw
bytes and usually don't replay. The
[dependency table](./overview.md#check-what-it-supports) lists each one. On
macOS, also start the test runner itself rather than through a launcher such as
`npm test` or a wrapper script, and use a Homebrew or uv Python (or a virtualenv
built on one), not Apple's `/usr/bin/python3` — see
[running natively on macOS](/docs/installation/macos-installation/#option-1-run-keploy-natively).
Keploy needs macOS 13 (Ventura) or later. On Intel Macs, install with
`keploy.io/install.sh` (CLI 3.9.23 or later): the Homebrew formula is Apple
silicon (arm64) only.

### Running on Windows {#windows}

`keploy mock` runs natively on **Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on an x64 PC** with Keploy 3.13.0 or later: no Administrator rights, no Docker, no WSL, and no certificate to install or trust. For containerized test suites or Windows on Arm, use Docker or [WSL](/docs/installation/windows-installation/#option-2-install-keploy-with-wsl).

Run your test suite from PowerShell, Command Prompt, or the VS Code terminal:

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

Add `--local` to keep the recording on disk in `keploy/` without signing in.

**Prove each test offline (`KEPLOY_PROVEN=1`).** Set the environment variable in your shell before running `keploy mock`:

```powershell
# PowerShell
$env:KEPLOY_PROVEN = "1"
keploy mock record --lock keploy.lock
keploy mock replay
```

```cmd
:: Command Prompt
set KEPLOY_PROVEN=1
keploy mock record --lock keploy.lock
keploy mock replay
```

From Keploy 3.13.0 on Windows, Go test binaries run on the frozen replay clock while non-Go test runners (`pytest`, `jest`, `playwright`, `mvn test`, `.NET`) run on the real clock by default (pass `keploy mock replay --freeze-time` explicitly when you want strict frozen-clock enforcement).

**Live output and clean stop.** Keploy runs your test command inside its own Windows pseudo console (ConPTY), so test output keeps line buffering and colors as tests run. Pressing **Ctrl+C** stops the test runner cleanly.

- Using VS Code? See [Run the extension on Windows](/docs/universal-mocker/vscode/windows/).
- Recording a running app locally instead of an existing test suite? See [Traffic Replay — Local quickstart](/docs/traffic-replay/quickstart/local/) and [Record and replay an HTTPS app on Windows](/docs/traffic-replay/run-locally/windows/).

Natively on Windows, Keploy understands the same outgoing dependency protocols as Linux and macOS (outgoing HTTPS from Go needs Go 1.27 or later); the [dependency table](./overview.md#check-what-it-supports) lists each one.

## Refresh in CI

Keep CI for replays, and record on your machine: a CI key can't record.
[Re-record in CI](./guides/ci.md#re-record-in-ci) shows a job that must
re-record, on a branch, with a key a person made.

By default `keploy mock` is **registry-first**: the set is uploaded to Keploy
after record and downloaded before replay automatically (registry use depends on
your plan). Pass `--local` to keep everything on disk — the `--local` loop is
also the one that runs without signing in.
