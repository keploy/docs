---
id: installation
title: Installation Overview
sidebar_label: Installation
description: "Install Keploy using the CLI or manually — quick setup guide with platform requirements for Linux, macOS, and Windows."
tags:
  - linux
  - ebpf
  - installation
  - install
keywords:
  - ebpf
  - installation
  - install
  - ubuntu
  - linux
  - windows
  - API Test generator
  - Auto Testcase generation
  - installation-guide
  - server-setup
  - macos
---

import PlatformRequirements from '../concepts/platform-requirements.md'

<PlatformRequirements/>

# Installation Overview

The install is the same whatever your plan. You need a free Keploy account to record and replay: the first `keploy record` or `keploy test` signs you in, and your plan decides which additional features are available.

## Quick Installation Using CLI

On **Linux** and **macOS**, install Keploy with:

```bash
 source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

The script installs Keploy in `~/.keploy/bin`, where it can [update itself](/docs/running-keploy/cli-commands/#update), and adds that folder to your `PATH`. On Linux, an install run as root or in a CI pipeline goes to `/usr/local/bin` instead.

You should see something like this:

```bash
       ▓██▓▄
    ▓▓▓▓██▓█▓▄
     ████████▓▒
          ▀▓▓███▄      ▄▄   ▄               ▌
         ▄▌▌▓▓████▄    ██ ▓█▀  ▄▌▀▄  ▓▓▌▄   ▓█  ▄▌▓▓▌▄ ▌▌   ▓
       ▓█████████▌▓▓   ██▓█▄  ▓█▄▓▓ ▐█▌  ██ ▓█  █▌  ██  █▌ █▓
      ▓▓▓▓▀▀▀▀▓▓▓▓▓▓▌  ██  █▓  ▓▌▄▄ ▐█▓▄▓█▀ █▓█ ▀█▄▄█▀   █▓█
       ▓▌                           ▐█▌                   █▌
        ▓

Keploy CLI

Available Commands:
  example           Example to record and test via keploy
  config --generate generate the keploy configuration file
  record            record the keploy testcases from the API calls
  test              run the recorded testcases and execute assertions
  update            Update Keploy

Flags:
      --debug     Run in debug mode
  -h, --help      help for keploy
  -v, --version   version for keploy

Use "keploy [command] --help" for more information about a command.
```

🎉 Wohoo! You are all set to use Keploy.

On **Windows** (x86-64), Keploy is a single `keploy.exe`, installed from PowerShell without Administrator — see [Run Keploy natively on Windows](/docs/installation/windows-installation/#option-1-run-keploy-natively).

## Other Installation Methods

<details>
<summary>Install using Docker</summary>

**_Downloading and running Keploy in Docker_**

With this method your application and Keploy's agent run in Docker, but the `keploy` CLI — which starts them both — runs on your machine. Use it when your app runs in containers. Natively on Linux, macOS, and Windows (from Keploy 3.9.25 for Redis, Kafka, Apache Pulsar and Amazon SQS), Keploy understands the same services: HTTP/HTTPS (HTTP/2 included), GraphQL, gRPC, PostgreSQL, MySQL, MongoDB, Redis, Kafka, Aerospike, Couchbase, Memcached, Apache HBase, Apache Pulsar, Amazon SQS, Amazon DynamoDB and Apache ZooKeeper; calls to any other service are captured only as raw bytes and usually don't replay.

1. Open up a terminal window.

2. Create a bridge network in Docker using the following docker network create command:

```bash
docker network create keploy-network
```

3. Install Keploy: on Linux and macOS (Apple Silicon, and Intel Macs from CLI 3.9.23) with the command below, on Windows with [the PowerShell steps](/docs/installation/windows-installation/#option-1-run-keploy-natively).

```shell
 source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

#### Examples:

**Record:**

```bash
keploy record -c "docker run -p <appPort>:<hostPort> --name <containerName> --network keploy-network <applicationImage>" --container-name "<containerName>" --buildDelay 60
```

**Test:**

```bash
keploy test --c "docker run -p <appPort>:<hostPort>  --name <containerName> --network keploy-network <applicationImage>" --delay 10
```

</details>

<details>
<summary>Install using Podman (Linux)</summary>

Keploy also records and tests applications that run in rootful Podman on Linux, started with `podman run` or `podman compose`: see the **Podman** tab under Linux in [Installing Keploy](/docs/server/installation/).

</details>

<details>
<summary>Install Manually</summary>

**_Downloading the Keploy binary yourself_**

These download the same `keploy` binary the install command above installs.

#### On Linux

Prerequisite: Linux kernel **5.10 or higher** (`uname -r` shows yours), `curl`, `gzip`, and `sha256sum`. This picks the build for your architecture and verifies its SHA-256 checksum before installing:

```bash
(
case "$(uname -m)" in
  x86_64) ARCH=amd64 ;;
  aarch64 | arm64) ARCH=arm64 ;;
  *) echo "unsupported architecture: $(uname -m)" >&2; false ;;
esac &&
  VER="$(curl -fsSL https://keploy.io/ent/dl/latest/release.txt | tr -d '[:space:]' | sed 's|^refs/tags/||; s|^v||')" &&
  ASSET="enterprise_linux_${ARCH}" &&
  TMP="$(mktemp -d)" &&
  trap 'rm -rf "$TMP"' EXIT &&
  curl -fsSL -o "$TMP/${ASSET}.gz" "https://keploy.io/ent/dl/${VER}/${ASSET}.gz" &&
  curl -fsSL -o "$TMP/checksums.txt" "https://keploy.io/ent/dl/${VER}/enterprise_${VER}_checksums.txt" &&
  (cd "$TMP" && grep "  ${ASSET}.gz\$" checksums.txt | sha256sum -c -) &&
  gzip -dc "$TMP/${ASSET}.gz" > "$TMP/${ASSET}" &&
  (cd "$TMP" && grep "  ${ASSET}\$" checksums.txt | sha256sum -c -) &&
  sudo install -m 0755 "$TMP/${ASSET}" /usr/local/bin/keploy
)
```

The same steps work inside **WSL** on Windows and inside a **Lima** VM on macOS.

#### On macOS

```bash
(
case "$(uname -m)" in
  arm64) ARCH=arm64 ;;
  x86_64) ARCH=amd64 ;;
  *) echo "unsupported architecture: $(uname -m)" >&2; false ;;
esac &&
  VER="$(curl -fsSL https://keploy.io/ent/dl/latest/release.txt | tr -d '[:space:]' | sed 's|^refs/tags/||; s|^v||')" &&
  ASSET="enterprise_darwin_${ARCH}" &&
  TMP="$(mktemp -d)" &&
  trap 'rm -rf "$TMP"' EXIT &&
  mkdir -p ~/.keploy/bin &&
  curl -fsSL -o "$TMP/${ASSET}.gz" "https://keploy.io/ent/dl/${VER}/${ASSET}.gz" &&
  curl -fsSL -o "$TMP/checksums.txt" "https://keploy.io/ent/dl/${VER}/enterprise_${VER}_checksums.txt" &&
  (cd "$TMP" && grep "  ${ASSET}.gz\$" checksums.txt | shasum -a 256 -c -) &&
  gzip -dc "$TMP/${ASSET}.gz" > "$TMP/${ASSET}" &&
  (cd "$TMP" && grep "  ${ASSET}\$" checksums.txt | shasum -a 256 -c -) &&
  chmod +x "$TMP/${ASSET}" &&
  mv -f "$TMP/${ASSET}" ~/.keploy/bin/keploy
)
export PATH="$HOME/.keploy/bin:$PATH"   # add this line to your ~/.zshrc too
```

Intel Mac (`enterprise_darwin_amd64`) builds are available from Keploy 3.9.23.

#### On Windows (x86-64)

Follow [the PowerShell steps](/docs/installation/windows-installation/#option-1-run-keploy-natively). On Windows on ARM, use the Linux steps inside WSL.

**_If you run Keploy inside WSL with Docker: setting up Docker Desktop for WSL 2_**

1. Install Docker Desktop for Windows from [here](https://docs.docker.com/desktop/windows/install/).

When developing on Windows with Docker Desktop and WSL 2, it's crucial to configure Docker Desktop to allow WSL 2 distributions to access the Docker daemon. This setup enables seamless integration between your Windows environment, WSL 2 Linux distros, and Docker.

By default, Docker Desktop may not be configured to work with all WSL 2 distros out of the box. Proper configuration ensures that you can run Docker commands from within your WSL 2 environment, allowing for a more native Linux development experience while leveraging the power of Windows.

> This setup is essential for Keploy to function correctly in a WSL 2 environment, as it needs to interact with the Docker daemon to manage containers and networks effectively.
> For detailed instructions on how to configure `Docker Desktop` for WSL 2, please refer to the [official Docker documentation](https://docs.docker.com/desktop/wsl/).

</details>
