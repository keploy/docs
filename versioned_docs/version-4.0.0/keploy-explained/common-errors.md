---
id: common-errors
title: Keploy Troubleshooting Guide
sidebar_label: Common errors
description: "Fix common Keploy problems: a refused API key, no tests recorded, flaky fields, slow app startup, MySQL handshakes, capture loss, Podman, sudo on Linux, HTTPS certificates, telemetry and go run apps on macOS."
tags:
  - explanation
  - faq
---

Find your symptom below. Each entry shows what you see, the cause and the fix.

### Keploy refuses your API key

**What you see**

`keploy record`, `keploy test` or a CI job logs:

```output
WARN	the API key in KEPLOY_API_KEY or ~/.keploy/cred.yaml was refused; trying the keploy login session instead. Replace or unset the key to silence this	{"reason": "this API key type is no longer supported; create a personal access token (kep_...) under Settings > API Keys, or, for a pipeline, a service-account key under Settings > Service Accounts, and use that instead"}
```

**Cause**

The key uses an older format that Keploy no longer accepts.

**Fix**

- On your machine: create a personal access token (`kep_...`) under **Settings > API Keys**, or unset the old key and run `keploy login`.
- In CI: create a service-account key under **Settings > Service Accounts**, or with `keploy service-account key create`, and store it as `KEPLOY_API_KEY`. See [Run Keploy in CI](/docs/ci-cd/overview/).

### No test cases are recorded

**What you see**

`keploy record` runs, but no files appear under `keploy/test-set-N/tests/`.

**Cause**

- Keploy did not start the app. It records only the app it starts with `-c`.
- The requests went to a different port or host than the app Keploy started.
- On Linux, Keploy could not get `sudo` for its eBPF agent.
- For a Docker app, the container or network name does not match what Keploy expects.

**Fix**

- Start the app through Keploy: `keploy record -c "<command that starts your app>"`.
- Send requests to the port that app listens on, while `keploy record` is running.
- On Linux, see [Keploy asks for your password](#linux-sudo).
- For Docker apps, follow the Docker steps on the [installation page](/docs/server/install/) for your platform.

### Tests fail on values that change every run

**What you see**

A replayed test fails only on fields such as timestamps, generated IDs or tokens.

**Cause**

Those fields differ on every run, so they never match the recording.

**Fix**

- Keep the replay that `keploy record` runs when you stop it: it learns noisy fields like these. Do not skip it with `--disableAutoReplay` unless you need to.
- Mark the remaining fields as noise in `keploy.yml`. See [Configuration file](/docs/running-keploy/configuration-file/).
- If the response changed on purpose, record the test again.

### The app is not ready when the tests start, or requests time out

**What you see**

The first tests fail with connection errors, or tests fail on slow endpoints.

**Cause**

By default, `keploy test` waits 5 seconds (`--delay`) for the app to start, and waits 5 seconds (`--api-timeout`) for each response.

**Fix**

- Raise `--delay` to cover your app's startup time, or pass `--health-url` so Keploy starts as soon as that URL returns 2xx.
- Raise `--api-timeout`, or set `test.apiTimeout` in `keploy.yml`, for slow endpoints.

### The configuration is not picked up

**What you see**

Settings you expect from a config file have no effect.

**Cause**

Keploy reads `keploy.yaml` or `keploy.yml` (`keploy.yaml` first) from the folder you run it in, or from `--config-path`.

**Fix**

- Run Keploy from the folder that holds `keploy.yaml` or `keploy.yml`, or pass `--config-path`.
- Run `keploy config defaults` to print every setting with its default value and check the key names.

### Is my protocol supported?

Without `--low-latency` (the default on every platform, and the only mode on macOS and Windows), Keploy records and replays incoming plain HTTP (REST and GraphQL), server-sent events, and, on Linux and macOS, gRPC without TLS (`h2c`). On Linux and macOS, an HTTPS client connection passes straight to your app without being read and records no test cases: serve plain HTTP while recording and replaying. On Windows, Keploy records outgoing HTTPS across Node.js, Python, Go (1.27 or later), Java (Java 8 or later), and .NET, and also records incoming HTTPS for Java (Java 8 or later) and .NET apps without installing any certificate: see [Record and replay an HTTPS app on Windows](/docs/traffic-replay/run-locally/windows/). With `keploy record --low-latency` on Linux, and eBPF capture in Kubernetes, Keploy also records incoming HTTPS (for OpenSSL, BoringSSL, Go, and Java TLS). For outgoing dependencies, Keploy mocks HTTP/HTTPS and common databases and services. For gRPC, `keploy test` takes `--grpc-port`, `--proto-file` and `--proto-dir`; for server-sent events, `--sse-port`. Which database and service protocols are mocked depends on your platform; see the [installation pages](/docs/server/install/).

### MySQL connection hangs during the handshake

**What you see**

Your application cannot reach MySQL while Keploy is running. The client reports a lost connection during the handshake, and the application often never finishes starting because its connection pool is stuck:

```output
ERROR 2013 (HY000): Lost connection to server at 'handshake: reading initial communication packet'
```

The same setup connects normally when you run it without Keploy.

**Cause**

- `disableMysqlAutoDetect` is set to `true`, and the port your database listens on is not listed in `mysqlPorts`.
- You are running a Keploy version that predates automatic MySQL port detection, which recognised only `3306` and `4000` unless you configured `mysqlPorts`.

**Fix**

- Remove `disableMysqlAutoDetect` from your config file, or set it to `false`. Keploy then identifies MySQL on any port on its own.
- If you need detection off, list every MySQL port your application uses:

  ```yaml
  mysqlPorts: [3307, 6033]
  ```

- On an older Keploy version, upgrade, or add the port to `mysqlPorts`.

See [MySQL port detection](../running-keploy/configuration-file.md#mysql-port-detection) for how Keploy identifies the protocol during Record and recovers the port during Test.

### Capture loss warning: "proxyless capture could not record an app's bytes"

**What you see**

While recording with `keploy record --low-latency`, a Kubernetes Sidecar with `low_latency_mode`, or the Kubernetes DaemonSet agent, Keploy logs:

```output
proxyless capture could not record an app's bytes: the app sent them with sendfile(2), ...
```

The recording is missing those bytes, and the test cases or mocks that carried them may be incomplete.

**Cause**

- The app moved the bytes without copying them through its own memory: `sendfile(2)` (for example nginx `sendfile on`, Tomcat's default sendfile, or Go's `http.ServeFile`), `splice(2)` (for example Go's `io.Copy` between two connections), or io_uring registered buffers.
- Less often: a `MSG_TRUNC` receive, which needs no change, or a page Keploy's hook could not read, logged as an error.
- Keploy's hooks missed the app's TCP bytes, for example a `recvmmsg`, `sendmmsg` or io_uring call in progress when another eBPF tool started or stopped, on an x86-64 kernel older than 6.3 (see [Keep Keploy's hooks from missing TCP bytes](../running-keploy/capture-loss.md#unseen)), or a single send or receive moved more than 16 MiB (see [Split sends and receives of more than 16 MiB](../running-keploy/capture-loss.md#too-large)).
- The capture ring buffer was full when the hook ran, under heavy capture load. Raise `KEPLOY_RINGBUF_SIZE_MB` (in the Kubernetes DaemonSet agent, `daemonset.ringbufSizeMB`) or reduce the capture load (see [Give the capture ring buffer more room](../running-keploy/capture-loss.md#ringbuf-drop)).

**Fix**

- Follow the `toRecordIt` field, if the line has one. [Capture loss warnings](../running-keploy/capture-loss.md), which the line's `docs` field links, describes each cause and what to do about it.

### Podman: the command is refused, the app doesn't start, or its image isn't found

**What you see**

Recording or testing an application that runs in Podman stops before it starts, with one of these:

```output
this keploy build cannot record or test applications that run in Podman. ...
```

```output
failed to prepare podman: keploy records and tests applications that run in Podman on Linux only
```

```output
podman is set up as podman-remote's client, ...
```

```output
podman could not say whether it runs locally ...
```

or, with compose, the app's container never starts and Podman says:

```output
Error: unrecognized namespace mode service:keploy-agent passed
```

or Podman can't find the application's image although `podman images` (without `sudo`) lists it, or the app runs but nothing is recorded.

**Cause**

- The `keploy` binary doesn't include Podman support: one built from the open-source repository, installed with `install.sh --oss`, or downloaded from the keploy/keploy GitHub releases.
- Keploy is older than v3.8.60 (`keploy -v`): it runs a Podman command as a host process, so the app starts but nothing is recorded, with no error.
- Keploy is running on macOS or Windows (including with Podman machine). Keploy records Podman applications on Linux only.
- Podman is a podman-remote client (set by `CONTAINER_HOST`, `CONTAINER_CONNECTION`, or `remote = true` in containers.conf), so the app would run in another Podman service, while Keploy's agent runs in the local rootful Podman.
- With compose, the compose provider is podman-compose, which Keploy doesn't support. Keploy re-runs itself with `sudo -E` and your `PATH`, so `sudo -E env "PATH=$PATH" podman compose version` shows the provider it gets. Podman takes `PODMAN_COMPOSE_PROVIDER`, else the first of containers.conf's `compose_providers` it finds (by default Docker's compose plugin, then `docker-compose`, then `podman-compose` on that `PATH`).
- With compose, the host doesn't run systemd, so Podman never runs the healthcheck of Keploy's agent service and the app's service, which waits for it, never starts.
- The image is in your rootless Podman. Keploy runs as root and drives the rootful Podman, which has its own images.

**Fix**

- Install or update Keploy with `source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"` (free with an account): Podman needs v3.8.60 or later.
- Run Keploy on the Linux machine whose rootful Podman runs the app, with `CONTAINER_HOST` and `CONTAINER_CONNECTION` unset (or `CONTAINER_HOST` set to the rootful socket, `unix:///run/podman/podman.sock`, with the rootful `podman.socket` enabled) and without `remote = true` in containers.conf.
- For compose, install Docker Compose (`docker-compose`) on that `PATH` and keep `podman-compose` out of containers.conf's `compose_providers`, or set `PODMAN_COMPOSE_PROVIDER` to docker-compose's path; and run it on a host with systemd, or use `podman run`.
- Build or pull the image with `sudo podman`. See [Platform requirements](/docs/concepts/platform-requirements/#podman).

### An HTTP service on port 3306 or 4000 gets no answer while recording

**What you see**

Your application calls an HTTP service on port `4000` (a common development port) or `3306`. Under `keploy record` the call never gets a response, and the client waits until its own timeout. The same service on another port works, and so does the call without Keploy.

**Cause**

- The port is listed in `mysqlPorts`. Keploy pins a listed port to MySQL and waits for a MySQL greeting that an HTTP service never sends.
- `disableMysqlAutoDetect` is set to `true` and `mysqlPorts` is empty, which pins `3306` and `4000` to MySQL.
- You are running an older Keploy version that took every connection to `3306` or `4000` for MySQL.

**Fix**

- Remove the port from `mysqlPorts`. List only ports that serve MySQL.
- Remove `disableMysqlAutoDetect` from your config file, or set it to `false`.
- On an older Keploy version, upgrade.

See [MySQL port detection](../running-keploy/configuration-file.md#mysql-port-detection) for how Keploy tells MySQL from other protocols on these ports.

### Linux: Keploy asks for your password, or a CI job stops at `sudo` {#linux-sudo}

**What you see**

On Linux, `keploy record`, `keploy test`, `keploy mock record` or `keploy mock replay` asks for your `sudo` password. Where nobody can type it, such as a CI runner or a script with no terminal, the command stops because `sudo` can't ask.

**Cause**

- On Linux, Keploy's agent, the process that records and replays the calls, uses eBPF, which needs root. Keploy runs as your user and starts its agent with `sudo`, unless Keploy itself runs as root.
- macOS needs no `sudo`: Keploy works in user space.

**Fix**

- Run `keploy` as your own user, and type your password when `sudo` asks.
- Where nobody can type a password, let that user run `sudo` without one. GitHub-hosted runners already do.
- Don't start Keploy itself with `sudo keploy`: the files it writes in your home folder are then owned by root, and a later run as your user can't update them. If a run warns `failed to persist refreshed tokens to ~/.keploy/tokens.yaml`, give the folder back to your user:

  ```bash
  sudo chown -R $USER ~/.keploy
  ```

### Linux: eBPF permission denied (tracepoints, BTF, capabilities) {#ebpf-permissions}

**What you see**

`keploy record` fails as the capture engine starts, with errors like
`Failed to attach eBPF tracepoint: operation not permitted`,
`Permission denied accessing /sys/kernel/debug/tracing`, or a bpf load
refused for want of privileges (exit code `3`). No test cases are
generated, because capture never initialized.

**What to run first**

On current builds, `keploy doctor` checks exactly these host
prerequisites and names the failing one:

- `privileges` — whether you are root or hold the capabilities native
  capture needs
- `kernel-btf` — whether `/sys/kernel/btf/vmlinux` is present
- `cgroup` — whether cgroup v2 is in use

```bash
keploy doctor
```

**Cause and fix**

Every step of an eBPF load is a privileged kernel operation — raising
the memlock limit, calling `bpf(2)`, opening perf events, attaching to
a cgroup, and reading tracefs — so a permission error from any of them
means the same thing: run elevated, or grant the capabilities.

- **Not root, no capabilities:** run `keploy record` as your own user
  and answer the `sudo` prompt for the agent — Keploy elevates the
  agent itself, so do not wrap Keploy in `sudo` (see
  [Linux: Keploy asks for your password](#linux-sudo) above).
  Granting the binary file capabilities (`setcap`) does **not**
  replace this: the agent launch decides elevation by uid alone,
  never by file capability, so a non-root run still goes through
  `sudo`. Where nobody can type a password (CI, scripts), allow
  your user passwordless `sudo` for the `keploy` binary, or use the
  Docker path below.
- **Inside Docker without privileges:** the container starts without
  the capabilities above, and usually without mounts of tracefs or
  bpffs. Run it `--privileged`, or grant at least `SYS_ADMIN`, `BPF`,
  `PERFMON`, and `NET_ADMIN`, mount tracefs
  (`-v /sys/kernel/debug:/sys/kernel/debug`), and mount the host
  bpffs at `/run/keploy/host-bpffs`
  (`-v /sys/fs/bpf:/run/keploy/host-bpffs`) — Keploy's own Docker
  launcher/Compose hook mounts bpffs itself, and without it capture
  still starts but in unprotected mode (crash protection off, one
  `WARN`; see `docs/kernel-safety.md` in the keploy/keploy
  repository). A plain `docker run` with no extra flags will hit
  exactly this error.
- **Memlock refused:** pinned eBPF programs need a raised
  `RLIMIT_MEMLOCK`. Raise it before the elevated run
  (`ulimit -l unlimited` in the root shell), or grant
  `CAP_SYS_RESOURCE` where your distribution requires it to raise
  the hard limit.
- **No kernel BTF:** kernels built without `CONFIG_DEBUG_INFO_BTF`
  have no `/sys/kernel/btf/vmlinux`; `keploy doctor` warns about
  this, and capture needs BTF — move to a BTF-enabled kernel.
  (Separate case: on 5.10–5.19 kernels BTF exists but
  `bpf_prog_info` lacks `attach_btf_id`; Keploy resolves targets
  via `/sys/kernel/btf/*` there. That path does not help a kernel
  with no BTF at all — see `docs/kernel-safety.md`.)
- **SELinux or AppArmor denials naming a bpffs path:** the crash-
  protection grace directory could not be created or pinned under
  the host bpffs mount. Check the named path's permissions and
  policy (see `docs/kernel-safety.md` in the keploy/keploy
  repository for the exact failure shapes).

A verifier rejection is different: if the kernel loaded the program
and then rejected its logic, no privilege fixes it — that log line
is a Keploy bug, not a permissions problem.

### Linux: `certutil is not installed` warning {#certutil-warning}

**What you see**

A run on Linux warns once:

```output
keploy could not add its CA to the NSS database Chromium-based browsers read: certutil is not installed. Install it (Debian/Ubuntu: apt-get install libnss3-tools; Fedora/RHEL: dnf install nss-tools); until then a browser rejects keploy's certificate and its HTTPS calls are neither recorded nor mocked
```

The run goes on.

**Cause**

Keploy records and replays HTTPS calls with a certificate authority (CA) of its own (see [entry 18](#https-ca)). Most clients trust it through the system trust store and the variables Keploy sets for your app. Chromium-based browsers (Chrome, Chromium, the Chromium that Playwright and Puppeteer drive, and Electron apps) read only their own NSS database, `$HOME/.pki/nssdb`. Keploy adds its CA there with NSS's `certutil`, and `certutil` isn't installed.

**Fix**

- If your tests don't drive a Chromium-based browser or another client that reads `$HOME/.pki/nssdb`, you can ignore the warning: every other client trusts Keploy's CA without it.
- If they do, install `certutil` and run again:

  ```bash
  # Debian or Ubuntu
  sudo apt-get install libnss3-tools
  # Fedora or RHEL
  sudo dnf install nss-tools
  ```

### HTTPS: do I need to trust Keploy's certificate? {#https-ca}

**What you see**

Keploy handles your app's HTTPS calls without asking you to install or trust a certificate yourself: on Linux and macOS it uses a per-run certificate authority (CA) with no keychain change on macOS, and on Windows (from Keploy 3.13.0) it adds nothing to the Windows certificate store or to your JDK.

**Cause**

Not an error. For each run:

- **Linux:** Keploy adds this run's CA to the system trust store, and to the NSS database Chromium-based browsers read when `certutil` is installed (see [entry 17](#certutil-warning)), and removes it when the run ends. Its agent runs as root, so it can.
- **macOS:** Keploy adds its CA inside each process it starts, in memory, so Go programs, which ask macOS to check certificates, trust it too. Your keychain isn't changed.
- **Environment variables:** The app inherits environment variables pointing at Keploy's per-run CA (`NODE_EXTRA_CA_CERTS` at the CA, and `SSL_CERT_FILE`, `REQUESTS_CA_BUNDLE` and `CARGO_HTTP_CAINFO` at a bundle of public root certificates plus Keploy's CA — your system's roots on Linux and macOS). On Linux and macOS (and during Windows replay), Java also gets a truststore of that bundle through `JAVA_TOOL_OPTIONS`. On Windows:
  - From Keploy 3.13.2, the bundle includes the Mozilla roots built into Keploy plus roots trusted by Windows for server authentication (`serverAuth`) that were added to `LocalMachine\ROOT` or `CurrentUser\ROOT` by an admin, Group Policy, or user (such as a corporate CA), excluding Microsoft's AuthRoot program roots and roots sharing a Mozilla root key, with roots in Windows' `Disallowed` store removed (before 3.13.2, the Mozilla roots alone).
  - If you set a usable `SSL_CERT_FILE`, it replaces both the built-in Mozilla roots and the Windows store roots (Keploy appends its per-run CA to your file).
- **Windows:** From Keploy 3.13.0, Keploy adds no certificate to Windows or to your JDK. Java (Java 8 or later) and .NET apps record incoming and outgoing HTTPS in-process and trust no Keploy certificate (passively without routing the app's connections through a proxy or adding a JDK truststore from 3.13.1, including TLS connections to PostgreSQL, MySQL, and MongoDB); Node.js, Python, and Go (1.27 or later) record and replay outgoing HTTPS using Keploy's per-run CA. See [Record and replay an HTTPS app on Windows](/docs/traffic-replay/run-locally/windows/).

**Fix**

- Nothing to do. Each JVM your app starts prints `Picked up JAVA_TOOL_OPTIONS: ...` during a run: the JVM prints that line whenever `JAVA_TOOL_OPTIONS` is set, and it's expected.
- Older Keploy versions put one fixed CA into the system trust store and left it there. To remove it from a machine that ran one, run `sudo keploy ca clean` on Linux (on Debian or Ubuntu, `sudo keploy ca clean --fresh` also rebuilds the system bundle), or `keploy ca clean` on Windows.

### Telemetry: what Keploy sends, and how to turn it off {#telemetry}

**What you see**

The Keploy CLI sends telemetry to Keploy:

- events about runs, such as how many tests and mocks a recording made, by kind of mock, and how a test run ended, with an installation ID, your OS and the Keploy version;
- sign-in events, when you sign in or the CLI renews your session, which carry your Keploy account's email address and IDs;
- crash reports, which carry the run's log and the machine's host name.

Events go to `telemetry.keploy.io`, and crash reports to Sentry.

**Cause**

Telemetry is on unless you turn it off.

**Fix**

Turn it off in one of these ways:

- `disableTele: true` in your project's `keploy.yml`: no Keploy command run in the project sends telemetry;
- `KEPLOY_DISABLETELE=true` or `DO_NOT_TRACK=1` in the environment, for example `export KEPLOY_DISABLETELE=true` in your shell profile: every Keploy command run from that shell;
- `--disable-tele` on one command, for example `keploy mock record --disable-tele`.

Any one of them covers everything above, including the agent Keploy starts, which gets your choice from the CLI even when it runs through `sudo`. Until the CLI has read your choice, it sends nothing. For the full self-hosted outbound inventory (including `k8s-proxy` and in-cluster `keploy-agent`), see [What is sent to Keploy](/docs/traffic-replay/connect-cluster/what-is-sent-to-keploy/).

The Keploy VS Code extension sends its own events. Turn them off with its `keploy.telemetry.enabled` setting or VS Code's `telemetry.telemetryLevel`; then every CLI the extension starts gets `KEPLOY_DISABLETELE=true`. See [the extension's Telemetry section](/docs/universal-mocker/vscode/commands-and-settings/#telemetry).

### macOS: the replay after `keploy record` stops for a `go run` app {#macos-go-run}

**What you see**

On a Mac, `keploy record -c "go run main.go"` records your tests and mocks, but the replay it starts right after you stop recording fails before any test runs:

```output
fork/exec /tmp/keploy-shim-<uid>/keploy-native-<pid>/go-exec: no such file or directory
...
the application exited before it accepted a connection: no test of the test-set was sent
```

It ends with a NEXT block whose phase is `verified_red`. The recording itself is complete.

**Cause**

In this release, on macOS, the replay that `keploy record` runs after recording can't start an app that `go run` builds. `keploy test -c "go run main.go"` runs it.

**Fix**

- Build the app and pass its binary, for the record and for every replay:

  ```bash
  go build -o app .
  keploy record -c "./app"
  keploy test -c "./app"
  ```

  Add `app` to `.gitignore`, or build it outside the repository, so the binary stays out of your commits.

- For a test set you've already recorded with `go run`, run `keploy test -c "go run main.go"`, or `keploy test -c "./app"` after the build.

If you’re still encountering issues after trying these solutions, feel free to reach out to the Keploy team on [Slack](https://keploy.io/slack).

## Related

- [Capture loss warnings](/docs/running-keploy/capture-loss/) — bytes the eBPF capture cannot record, and how to record them.
- [Debugger Guide](/docs/keploy-explained/debugger-guide/) — debug Keploy with the VS Code debugger.
- [Running Keploy on Windows in WSL](/docs/keploy-explained/windows-wsl/) — WSL setup and fixes.
- [Running Keploy on macOS in a Linux VM (Lima)](/docs/keploy-explained/mac-linux/) — macOS setup with Lima.
- [API Testing — Frequently Asked Questions](/docs/keploy-explained/api-testing-faq/) — common API testing questions.
