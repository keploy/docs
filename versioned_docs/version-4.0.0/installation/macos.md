---
id: macos-installation
title: Installing Keploy on macOS
sidebar_label: macOS
pagination_label: macOS
description: A guide to running Keploy on macOS — natively, or with Lima or Docker.
tags:
  - installation
keywords:
  - macos
  - installation
  - docker
  - lima
---

# Installing Keploy on macOS

Keploy now runs **natively on macOS** (Apple Silicon, and Intel Macs from Keploy 3.9.23) — you can record and replay an app that runs directly on your Mac, with no Lima VM and no Docker. Native macOS support intercepts traffic in userspace (there is no eBPF on macOS), so it needs no root and installs nothing system-wide.

Native macOS support covers **Go, Node.js, Python and Java** apps, including their HTTPS traffic. From Keploy 3.9.25 for Redis, Kafka, Apache Pulsar and Amazon SQS, it understands the same calls as Linux: **HTTP/HTTPS (HTTP/2 included), GraphQL, gRPC, PostgreSQL, MySQL, MongoDB, Redis, Kafka, Aerospike, Couchbase, Memcached, Apache HBase, Apache Pulsar, Amazon SQS, Amazon DynamoDB and Apache ZooKeeper**; calls to any other service are captured only as raw bytes and usually don't replay. If your app runs in containers, use [Docker](#option-3-install-keploy-with-docker).

:::note Keploy needs a free account

`keploy record` and `keploy test` sign you in before they run. The first time you use either, Keploy prints a URL and opens your browser at [app.keploy.io](https://app.keploy.io) to sign in; the session is then cached in `~/.keploy/tokens.yaml` and reused.

- **No browser available** (a remote shell, a container): run with `--manual-login` and paste an API key from your Keploy Console when prompted.
- **CI, or any non-interactive run**: set `KEPLOY_API_KEY` (or pass `--api-key`) and Keploy skips the sign-in prompt entirely.
- **Offline**: the local mock loop — `keploy mock record --local` and `keploy mock replay --local` — is the one pair that runs without signing in. While you are signed out it logs a harmless `failed to validate user role` line and then runs normally. This is the mock loop, not a replacement for `keploy record` and `keploy test` — see [Mock your tests](/docs/universal-mocker/mock-your-tests/).

A free account is enough to record and replay. Free-tier runs are subject to a usage allowance.

:::

👉 **Choose your preferred method:**

- [Option 1: Run Keploy natively (recommended)](#option-1-run-keploy-natively)

- [Option 2: Install Keploy with Lima](#option-2-install-keploy-with-lima)

- [Option 3: Install Keploy with Docker](#option-3-install-keploy-with-docker)

## Option 1: Run Keploy natively

:::note Apple Silicon and Intel Macs

Keploy runs natively on **Apple silicon** (arm64) and, from Keploy **3.9.23**, on **Intel Macs** (x86-64) via the install script (`keploy.io/install.sh`) and `keploy update`. The Homebrew formula (`brew install keploy/tap/keploy`) is **Apple silicon (arm64) only** — on an Intel Mac, use the install script below.

:::

1. **Install Keploy**

   :::tip Using VS Code?

   The [Keploy VS Code extension](/docs/universal-mocker/vscode/) downloads this same CLI into this same folder, `~/.keploy/bin`, by itself, so you can skip this step. Installed either way, the extension, your terminals and your coding agent run one `keploy`.

   :::

   ```bash
   source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
   ```

   **Prerequisites:** `curl`, `/usr/bin/gzip`, and `/usr/bin/shasum` (all built into macOS; Homebrew also unpacks `.gz` natively on Apple Silicon, and `keploy update` requires no external tools).

2. **Record your app** — pass the command that starts it, exactly as you run it yourself:

   ```bash
   keploy record -c "<your app command>"
   ```

   For example, a Go binary, a Node server, a Python app or a Java jar:

   ```bash
   keploy record -c "./myapp"          # Go
   keploy record -c "node server.js"   # Node.js
   keploy record -c ".venv/bin/python app.py"   # Python, from a virtualenv
   keploy record -c "${JAVA_HOME:-$(/usr/libexec/java_home)}/bin/java -jar target/app.jar"   # Java
   ```

3. **Replay the recorded tests**:

   ```bash
   keploy test -c "<your app command>" --delay 10
   ```

:::note Good to know

- **No password prompt.** Native macOS interception needs no privileges, so `keploy record`/`test` do not ask for `sudo`.
- **Use your own Python and Java.** Apple's `/usr/bin/python3` and `/usr/bin/java` are protected by macOS and record nothing. Use a Homebrew or uv Python, or a virtualenv built on one — with pyenv, its real interpreter (`$(pyenv which python3)`), not the shim — and your JDK's own `java`: `"${JAVA_HOME:-$(/usr/libexec/java_home)}/bin/java" -jar target/<your-app>.jar` (any `java` on your `PATH` other than Apple's `/usr/bin/java`, such as SDKMAN's or Homebrew's, works as it is).
- **Run the real executable, not a launcher.** macOS strips the interception from `npm start`, a `make` recipe, or a wrapper shell script (it is dropped when the OS runs a protected system binary). Run the app's actual command — `node server.js` rather than `npm start`, or build first and run the binary. Keploy warns you if it never got loaded.
- **Go HTTPS on macOS.** Go verifies TLS through the macOS Security framework; Keploy makes its interception CA trusted for your app's process only, so recording an HTTPS Go app works without touching your system keychain. Apps that pin a certificate (an explicit root pool) are the exception.

:::

## Option 2: Install Keploy with Lima

1. **Check if Lima is installed**  
   If you already have a Lima instance, make it writable (see step 3) and go to Step 5, using its name in place of `debian-12`.

2. **Install Lima**

   ```bash
   brew install lima
   ```

3. **Create a Debian instance**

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

   Then `cd` into your project under `/Users/<you>/…` to record it.

7. **Verify the installation**

   ```bash
   keploy --version
   ```

✅ If the version shows up, Keploy is installed successfully!

## What's Next?

### 🎬 [Start Capturing Test Cases](/docs/traffic-replay/quickstart/local/)

Follow the [Local quickstart](/docs/traffic-replay/quickstart/local/) to record your running app's API calls as tests and mocks, then replay them offline.

---

## Option 3: Install Keploy with Docker

:::note macOS CLI support

With this option your application and Keploy's agent run in containers, driven by the native macOS `keploy` CLI installed in step 3 (supported on Apple Silicon and, from Keploy 3.9.23, on Intel Macs via the install script; Homebrew is Apple Silicon only).

:::

1. **Make sure Docker is installed**
   You’ll need Docker Desktop running on macOS.

2. **Create a Docker bridge network**

   ```bash
   docker network create keploy-network
   ```

3. **Install Keploy**

   ```bash
   source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
   ```

   **Prerequisites:** `curl`, `/usr/bin/gzip`, and `/usr/bin/shasum` (all built into macOS; Homebrew also unpacks `.gz` natively on Apple Silicon, and `keploy update` requires no external tools).

4. **Verify the installation**

   ```bash
   keploy --version
   ```

✅ If the version shows up, Keploy is installed successfully!

## What's Next?

🎬 Start Capturing Test cases

### ▶️ Record

```bash
keploy record -c "docker run -p 8080:8080 --name <containerName> --network keploy-network <applicationImage>" \
--container-name "<containerName>" --build-delay 60
```

### 🧪 Test

```bash
keploy test -c "docker run -p 8080:8080 --name <containerName> --network keploy-network <applicationImage>" \
--delay 10 --build-delay 60
```

## 🎉 Congratulations!

You’ve successfully set up **Keploy on macOS** — natively, or with **Lima** or **Docker**. Follow the [Local quickstart](/docs/traffic-replay/quickstart/local/) to record and replay your app end to end.
