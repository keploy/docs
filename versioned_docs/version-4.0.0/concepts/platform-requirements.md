---
id: platform-requirements
title: Keploy Platform-Specific Requirements
sidebar_label: Platform-Specific Requirements
description: "Platform-specific requirements for Keploy on macOS, Windows, and Linux — native support on each, when to use Docker, Podman, Lima or WSL, and kernel version prerequisites."
tags:
  - linux
  - ebpf
  - installation
  - install
keywords:
  - podman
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
---

## Requirements by platform

Below is a table summarizing the tools needed for both native and Docker installations of Keploy on macOS, Windows, and
Linux:

| Operating System                                                                             | Without Docker                                             | Docker Installation       | Prerequisites                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="/docs/img/os/apple-logo.svg" width="15" height="15" alt="macOS" /> **macOS**       | ✓ Native, Apple Silicon and Intel (Go, Node, Python, Java) | [Guide](/server/install/) | **Native: nothing to install** — no Docker, no Lima, no `sudo`. <br/> Intel Macs are supported from CLI 3.9.23 with `keploy.io/install.sh` (Homebrew is Apple Silicon only). Only if you choose a container route: Docker Desktop 4.25.2+, or Lima.                                                                                                                    |
| <img src="/docs/img/os/windows-logo.svg" width="15" height="15" alt="Windows" /> **Windows** | ✓ Native, x86‑64 (Go, Node, Python, Java 8+, .NET)         | [Guide](/server/install/) | **Native:** Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later (x86-64): no WSL, no Docker, no Administrator. <br/> For containerized apps or Windows on ARM: [WSL](https://learn.microsoft.com/en-us/windows/wsl/install#install-wsl-command) (`wsl --install`, Windows 10 2004+/build 19041+ or Windows 11), or Docker Desktop 4.25.2+. |
| <img src="/docs/img/os/linux-logo.svg" width="15" height="15" alt="Linux" /> **Linux**       | ✓                                                          | ✓                         | Linux kernel 5.10 or higher                                                                                                                                                                                                                                                                                                                                            |

Keploy runs natively on macOS (Apple Silicon, and Intel Macs from Keploy 3.9.23) and Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later (x86‑64): neither has eBPF, so it intercepts traffic in userspace on both, and neither needs `sudo` or Administrator. Natively on macOS and Windows (from Keploy 3.9.25 for Redis, Kafka, Apache Pulsar and Amazon SQS), Keploy understands the same outgoing dependency services as Linux: HTTP/HTTPS (HTTP/2 included), GraphQL, gRPC (plain-TCP `h2c` on native Windows), PostgreSQL, MySQL, MongoDB, Redis, Kafka, Aerospike, Couchbase, Memcached, Apache HBase, Apache Pulsar, Amazon SQS, Amazon DynamoDB and Apache ZooKeeper. Without `--low-latency` (the only mode on macOS), incoming HTTPS connections pass to your app without being read. On Windows, Keploy records outgoing HTTPS across Node.js, Python, Go (1.27 or later), Java (Java 8 or later), and .NET, and also records incoming HTTPS for Java (Java 8 or later) and .NET apps without installing any certificate: see [Record and replay an HTTPS app on Windows](/docs/traffic-replay/run-locally/windows/). Docker, Lima (macOS) and WSL (Windows) remain supported alternatives for containerized apps, and WSL is the route on Windows on ARM. On Intel Macs, use the install script (`keploy.io/install.sh`, CLI 3.9.23 or later); the Homebrew formula is Apple Silicon (arm64) only.

Low-latency recording (`keploy record --low-latency`, or a Kubernetes Sidecar with `low_latency_mode`) and the Kubernetes DaemonSet agent capture with eBPF hooks that arm64 kernels support only from 6.4 (x86-64 kernels from 5.10). On an older arm64 kernel, record without low latency, and use Sidecar mode without `low_latency_mode` in Kubernetes.

## Podman

On Linux, Keploy records and tests applications that run in Podman as well as in Docker. In a `keploy record` or `keploy test` command, use `podman run` (or `podman compose`) where these docs use `docker run` (or `docker compose`). Run every other container command they give, such as creating the network, building the image or starting a database with `docker run -d`, as `sudo podman ...`, so that it is in the rootful Podman Keploy uses. See the **Podman** tab under Linux in [Installing Keploy](/docs/server/install/) for the commands.

- **Rootful Podman.** Keploy's agent loads eBPF, which a rootless Podman can't grant, so Keploy drives the rootful Podman and runs as root (it re-runs itself with `sudo` when it needs to). Images and containers you created with Podman without `sudo` aren't visible to it: build or pull your app's image with `sudo podman`.
- **Podman's API.** Keploy talks to Podman's Docker-compatible API. If the rootful `podman.socket` is enabled (`sudo systemctl enable --now podman.socket`) it uses that; otherwise it starts Podman's API service for the run and stops it when Keploy exits.
- **Compose.** `podman compose` (Podman 4.7 or later; Keploy is tested with Podman 5) works with Docker Compose v2 or later (`docker-compose`) as its compose provider, on a host that runs systemd: Podman runs healthchecks with systemd timers, and your app's service waits for the healthcheck of Keploy's agent service. podman-compose isn't supported.
- **Local Podman on Linux only.** A Podman set up as a podman-remote client (for example with `CONTAINER_HOST`, `CONTAINER_CONNECTION`, or `remote = true` in containers.conf) runs containers in another Podman service, but Keploy's agent runs in the local rootful Podman, so Keploy refuses it. On macOS and Windows, including Podman machine, Keploy refuses Podman commands: its agent uses Linux's eBPF.
- **Which Keploy.** Podman support is in the Keploy that `source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"` installs (free with an account), from v3.8.60. A `keploy` built from the open-source repository refuses Podman commands and says where to get it.
