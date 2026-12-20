---
id: linux-installation
title: Installing Keploy on Linux
sidebar_label: Linux
pagination_label: Linux
description: A quick guide to installing Keploy on Linux.
tags:
  - installation
keywords:
  - linux
  - installation
---

# Installing Keploy on Linux

Keploy uses eBPF to intercept API calls on network layer and generates test cases and mocks/stubs. Installing Keploy on Linux is super easy it works on **any Linux distribution** with a simple one-click installation 🚀

## 1. Install Keploy

:::tip Using VS Code?

The [Keploy VS Code extension](/docs/universal-mocker/vscode/) downloads this same CLI into `~/.keploy/bin` by itself, so you can skip this step. Run as your own user, not as root, the command below installs into that same folder, so the extension, your terminals and your coding agent run one `keploy`. Run as root, it installs into `/usr/local/bin` instead, and the extension keeps its own copy in your home folder.

:::

Run the following command in your terminal:

```bash
source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
```

**Prerequisites:** `bash`, `curl`, and `sha256sum` (from `coreutils`, or `shasum`, required to verify downloads). `gzip` is recommended for ~64% smaller downloads; when `gzip` is absent (for example in `ubi9-minimal` or stock `amazonlinux:2023`), the installer automatically falls back to the SHA-256-verified uncompressed binary. `keploy update` uses Go's built-in `compress/gzip` and `crypto/sha256` and requires no external tools.

:::note Keploy needs a free account

`keploy record` and `keploy test` sign you in before they run. The first time you use either, Keploy prints a URL and opens your browser at [app.keploy.io](https://app.keploy.io) to sign in; the session is then cached in `~/.keploy/tokens.yaml` and reused.

- **No browser available** (a remote shell, a container): run with `--manual-login` and paste an API key from your Keploy Console when prompted.
- **CI, or any non-interactive run**: set `KEPLOY_API_KEY` (or pass `--api-key`) and Keploy skips the sign-in prompt entirely.
- **Offline**: the local mock loop — `keploy mock record --local` and `keploy mock replay --local` — is the one pair that runs without signing in. While you are signed out it logs a harmless `failed to validate user role` line and then runs normally. This is the mock loop, not a replacement for `keploy record` and `keploy test` — see [Mock your tests](/docs/universal-mocker/mock-your-tests/).

A free account is enough to record and replay. Free-tier runs are subject to a usage allowance.

:::

## 2. Verify Installation

After installation, check if Keploy is working by running:

```bash
keploy --version
```

✅ If you see the version number, Keploy has been installed successfully!

## 🎉 Congratulations!

You’ve successfully installed **Keploy on Linux**.

## What's Next?

### 🎬 [Start Capturing Test Cases](/docs/traffic-replay/quickstart/local/)

Follow the [Local quickstart](/docs/traffic-replay/quickstart/local/) to record your running app's API calls as tests and mocks, then replay them offline.
