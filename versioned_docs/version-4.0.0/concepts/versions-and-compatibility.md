---
id: versions-and-compatibility
title: Versions and compatibility
sidebar_label: Versions and compatibility
description: "The minimum Keploy CLI, k8s-proxy chart, VS Code extension and SDK version each feature needs, as the docs state them, and what the docs version labels mean."
keywords:
  - keploy versions
  - minimum version
  - compatibility
  - k8s-proxy chart version
  - keploy cli version
---

Each table lists a feature, the minimum version that has it, and the page that says so. A feature that isn't listed has no stated minimum in these docs: the current release has it. To update the CLI, run `keploy update`. To see your k8s-proxy settings and chart version, run `keploy k8s values`.

## Keploy CLI

| Feature                                                                                                                                             | Minimum version | Source                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------- |
| Running an app in rootful Podman on Linux                                                                                                           | 3.8.60          | [CLI commands](/docs/running-keploy/cli-commands/)               |
| `keploy.exe` signed by Keploy Inc (3.8.127 was unsigned and flagged by Microsoft Defender)                                                          | 3.8.128         | [Windows](/docs/installation/windows-installation/)              |
| Answering a call with a new id from a similar recorded call, in a replay of the whole run (`keploy mock replay`)                                    | 3.9.4           | [Universal Mocker overview](/docs/universal-mocker/overview/)    |
| CI recipe, `keploy mock ci` (and the VS Code extension's **Wire CI** recipe)                                                                        | 3.9.13          | [Universal Mocker overview](/docs/universal-mocker/overview/)    |
| Skipped test names from `keploy.lock` in the VS Code Testing view                                                                                   | 3.9.17          | [VS Code: replay results](/docs/universal-mocker/vscode/replay/) |
| Native Windows (Windows 10 version 1809+, Windows 11, or Windows Server 2019+ on x64)                                                               | 3.9.19          | [Universal Mocker overview](/docs/universal-mocker/overview/)    |
| Native macOS on Intel Macs (with `keploy.io/install.sh`; Homebrew is Apple silicon only)                                                            | 3.9.23          | [Install](/docs/server/install/)                                 |
| UI journey replay as Playwright tests, `keploy ui run` (Linux and macOS)                                                                            | 3.9.24          | [UI Testing CLI reference](/docs/ui-capture/cli/)                |
| Redis, Kafka, Apache Pulsar and Amazon SQS, natively on macOS and Windows                                                                           | 3.9.25          | [Install](/docs/server/install/)                                 |
| VS Code sign-in through the browser with no code to copy                                                                                            | 3.9.26          | [VS Code](/docs/universal-mocker/vscode/)                        |
| Native Windows Java 8+ and .NET HTTPS capture with no certificate installed, automatic app trust, ConPTY, and VS Code extension 3.5.1 on Windows    | 3.13.0          | [Windows](/docs/traffic-replay/run-locally/windows/)             |
| Passive Windows recording for Java 8+ and .NET apps (direct connections with no proxy redirection, no certificate installed, and no JDK truststore) | 3.13.1          | [Windows](/docs/traffic-replay/run-locally/windows/)             |

## k8s-proxy

k8s-proxy is installed with its Helm chart, `k8s-proxy-chart`. The pages give these as k8s-proxy or chart versions.

| Feature                                                                                             | Minimum version | Source                                                                              |
| --------------------------------------------------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------- |
| Per-endpoint noise rules (an older chart drops them before they're saved)                           | 3.8.28          | [Noise fields](/docs/traffic-replay/auto-replay/noise/)                             |
| DaemonSet capture without the `RecordingSession` and `ReplaySession` custom resources               | 3.8.31          | [DaemonSet vs sidecar](/docs/traffic-replay/connect-cluster/capture-mode/)          |
| `daemonset.jvmAgent.preload` (`auto`, `on` or `off`) for Java TLS capture                           | 3.8.33          | [Java TLS capture](/docs/running-keploy/java-tls-capture/)                          |
| Replay scheduling in cluster settings                                                               | 3.8.35          | [Cluster settings](/docs/traffic-replay/connect-cluster/cluster-settings/)          |
| The Helm values these docs describe                                                                 | 3.8.36          | [Helm values](/docs/traffic-replay/helm-values/)                                    |
| Dynamic deduplication for Java apps compiled for Java 27 (Java 26 or below works on earlier charts) | 3.9.0           | [Dynamic deduplication](/docs/traffic-replay/record-traffic/dynamic-deduplication/) |

## VS Code extension

| Feature                                                                                                                                 | Minimum version | Source                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------ |
| The extension itself                                                                                                                    | VS Code 1.125   | [VS Code](/docs/universal-mocker/vscode/#requirements)       |
| Windows 10 (version 1809+), Windows 11, and Windows Server 2019+ on x64                                                                 | Extension 3.1.9 | [VS Code on Windows](/docs/universal-mocker/vscode/windows/) |
| Guided onboarding, Safety-Net Home, Replay on Save, Failure view, and Dashboard                                                         | Extension 3.4.0 | [VS Code](/docs/universal-mocker/vscode/)                    |
| Sidebar header switch to Keploy on Home and automatic dismissal of earlier replay-failed notifications                                  | Extension 3.4.1 | [VS Code](/docs/universal-mocker/vscode/)                    |
| Graceful stop (Ctrl+C first, **Stopping…** state, and **Force stop**) for recordings and replays, and Windows Keploy CLI 3.13.0 minimum | Extension 3.5.1 | [VS Code on Windows](/docs/universal-mocker/vscode/windows/) |

## SDKs

| SDK                                    | Feature                                                                                                   | Minimum version | Source                                                                                     |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------ |
| Go SDK (`github.com/keploy/go-sdk/v3`) | Dynamic deduplication (safe duplicate removal)                                                            | v3.4.1          | [Dynamic deduplication](/docs/keploy-cloud/deduplication/#go-apps)                         |
| Java SDK (`io.keploy:keploy-sdk`)      | Dynamic deduplication (the current release is 2.4.0)                                                      | 2.3.0           | [Java SDK](/docs/server/sdk-installation/java/)                                            |
| UI capture SDK (`@keploy/capture-sdk`) | Each route a visitor opens is its own flow; Do Not Track and Global Privacy Control honoured by default   | 3.1.0           | [Single-page apps](/docs/ui-capture/spa-navigation/), [Privacy](/docs/ui-capture/privacy/) |
| UI capture SDK (`@keploy/capture-sdk`) | `fetch` and `XMLHttpRequest` patched as soon as `init()` is called, so early requests are recorded        | 3.2.0           | [Install the SDK](/docs/ui-capture/install-sdk/)                                           |
| UI capture SDK (`@keploy/capture-sdk`) | `data-keploy-mask` stamping, continuous boot-read retention, and `rrweb` `^2.2.2` iframe fixes            | 3.3.0           | [SDK 3.3.0 release notes](/docs/ui-capture/capture-sdk-3-3-0-release-notes/)               |
| UI capture SDK (`@keploy/capture-sdk`) | Linear-time URL redaction (no Firefox recursion error on large bodies) and anchored async refusal backoff | 3.3.1           | [SDK 3.3.1 release notes](/docs/ui-capture/capture-sdk-3-3-1-release-notes/)               |
| UI capture SDK (`@keploy/capture-sdk`) | Ignored requests, such as the SDK's own uploads, no longer start the body worker                          | 3.3.2           | [SDK 3.3.2 release notes](/docs/ui-capture/capture-sdk-3-3-2-release-notes/)               |
| UI capture SDK (`@keploy/capture-sdk`) | Fast-skip absent credential forms during redaction (the current release is 3.3.3)                         | 3.3.3           | [SDK 3.3.3 release notes](/docs/ui-capture/capture-sdk-3-3-3-release-notes/)               |

## Exact matching by default {#exact-matching-by-default}

Exact mock matching with automatic noise learning is Keploy's single built-in matching path across **Linux, macOS, and Windows x64** (on Windows on Arm, run Keploy in WSL). There is no opt-in or opt-out switch.

### Removed flags, config keys, environment variable, and header

Legacy fuzzy-matching, flag-toggle, and superseded settings have been removed outright with no compatibility shim. Passing a removed CLI flag or `keploy.yml` key fails with the CLI's standard unknown-flag or unknown-key error.

| Kind                 | Removed items                                                                                                                                                                                                                                                      | Replacement / default behavior                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| CLI flags            | `--proven`, `--must-pass`, `--max-fail-attempts`, `--flaky-check-retry`, `--mock-noise-detection`, `--schema-noise-detection`, `--health-poll-timeout`, `--auto-replay-health-poll-timeout`, `--disable-mapping`, `--update-test-mapping`, `--remove-unused-mocks` | Exact matching and learning are always on; readiness waits without a fixed poll timeout (keep `--health-url`); each test uses its recorded mapping. |
| `keploy.yml` keys    | `disableMapping`, `test.updateTestMapping`, `test.removeUnusedMocks`, `test.preserveFailedMocks`, `test.disableStatefulMocks`                                                                                                                                      | Remove these keys from `keploy.yml` if present.                                                                                                     |
| Environment variable | `KEPLOY_PROVEN`                                                                                                                                                                                                                                                    | Unneeded — exact matching and learning are always on with no opt-out switch. Remove it from shell scripts and CI workflows.                         |
| HTTP header          | `X-Keploy-Proven`                                                                                                                                                                                                                                                  | Removed; CLI and agent always run exact matching.                                                                                                   |

### Behavioral and upgrade notes

- **Automatic migration of existing recordings:** Auto-replay automatically runs a learn/re-record pass on pre-upgrade recordings so existing test suites continue working without a manual re-record.
- **Outgoing mock misses (`keploy record`/`test` vs `keploy mock`):** In `keploy record` and `keploy test`, outgoing mock misses are reported in the mismatch report and do not fail the test. In `keploy mock replay`, `--on-miss fail` (the default) continues to fail the run on misses.
- **Logs and mismatch reports privacy default (`KEPLOY_LOG_CONTENT`):** Default logs and mismatch reports omit raw request and response payloads so sensitive traffic is not written to logs or reports. Set `KEPLOY_LOG_CONTENT=1` to opt in to raw payload logging when debugging locally.
- **gRPC / protobuf (`protoscope`):** Without `--proto-file` or `--proto-dir`, protobuf matching via `protoscope` compares repeated fields in order (both top-level and nested; distinct fields may appear in any order). Because Go maps serialize on the wire as repeated fields in non-deterministic order, pass `--proto-file` (or `--proto-dir`) to compare messages by schema.
- **PostgreSQL simple-protocol and embedded SQL constants:** Exact matching compares constants and literal types embedded in SQL text for both extended statements and simple-protocol queries (`lib/pq` with no arguments, `pgx` simple mode: `SET search_path TO '...'`, `CALL`, `INTERVAL`, type modifiers, typed literals, and `BEGIN` options). Pre-upgrade recordings missing those constants miss with a prompt to re-record; statements without embedded constants or with only plain string binds are unaffected. Non-UTF-8 SQL text is not answered because its constants cannot be parsed.
- **Generic TCP session-tier first exchange:** On a long-lived generic TCP connection, when no single test wholly contains the connection's first exchange, that exchange stays session-tier (shared across the session rather than scoped to and judged against an individual test).
- **`k8s-proxy` failure ranking:** `k8s-proxy` does not rank `UNSTABLE_ORDER`.
- **Linux 5.10 uprobe known issue:** On Linux 5.10 kernels, uprobe-based TLS/runtime hooks can fail to attach or behave inconsistently on some builds; if you observe uprobe capture warnings on Linux 5.10, upgrade to a newer kernel where possible or review [Capture loss warnings](/docs/running-keploy/capture-loss/).

## What the docs version labels mean

- **These docs describe the current release** of every product. They have one current version.
- **"3.x" was the Keploy CLI's major version**, shown on the old version menu. It never labelled the docs.
- **v2 and v1 are archived docs.** They predate Traffic Replay, Universal Mocker and UI Testing, so they have none of those pages. Use them only for an old install that you can't update.
