---
id: what-is-sent-to-keploy
title: What is sent to Keploy in self-hosted mode
sidebar_label: What is sent to Keploy
pagination_label: What is sent to Keploy
description: "Complete inventory of every outbound connection, host, port, payload field, server-side handling rule, and opt-out switch for self-hosted Kubernetes and Linux VM installs (k8s-proxy, keploy-agent, and VM replay services), plus a summary of Keploy CLI outbound traffic."
keywords:
  - self-hosted keploy data
  - keploy outbound traffic
  - keploy telemetry
  - k8s-proxy outbound
  - keploy privacy
  - endpointKeys
  - failureReason
---

In a [self-hosted install](/traffic-replay/connect-cluster/self-hosted/), your recorded Traffic Replay test cases, dependency mocks, and replay reports stay in your own database and object storage. However, `k8s-proxy`, the in-cluster `keploy-agent`, and the Keploy CLI still make specific outbound connections.

This page covers **Kubernetes** and **Linux VM** self-hosted installs (`k8s-proxy` / `keploy-cp`, `keploy-agent`, and Linux VM replay services) and summarizes outbound traffic from the Keploy CLI. For both Kubernetes and Linux VM deployments, it lists every outbound host, port, component, endpoint, and payload field, how Keploy handles those fields on ingest, how to disable optional traffic, and what stays inside your network.

## Outbound destinations at a glance

All outbound traffic uses HTTPS on port `443` unless you point a setting at an internal URL on another port.

| Host and port                                                                                                                              | Component                                                                                                                                                                                     | Purpose                                                                                                                                                                                                                                                                                                                                               | Default                                                                                                                                                                                                       | How to turn off or redirect                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api.keploy.io:443` (or `keploy.apiServerUrl` / `KEPLOY_API_SERVER_URL`)                                                                   | `k8s-proxy` (Kubernetes and Linux VM `keploy-cp.service`), Enterprise CLI (directly or relayed through `k8s-proxy`)                                                                           | Cluster auth, heartbeats, always-on usage metering, app directory mirror, token authorization, daily bug summary (Kubernetes `k8s-proxy`), review lookups, API-test jobs if triggered, explicit debug bundle shares, and (for signed-in CLI commands not routed through a self-hosted proxy) plan checks, test run reports, and mock registry uploads | On                                                                                                                                                                                                            | Point `keploy.apiServerUrl` (Kubernetes) or `--api-server-url` / `KEPLOY_API_SERVER_URL` (Linux VMs) at your own API server; set `bugSummary.enabled=false` in Kubernetes (or `KEPLOY_BUG_SUMMARY=false` in `/etc/keploy-cp/cp.env` + `sudo systemctl restart keploy-cp.service`). Both `KEPLOY_ACCESS_KEY` and `KEPLOY_API_SERVER_URL` are required for `keploy-cp.service` to start. For CLI runs, use `--local`, `--disableReportUpload`, or `--disableMockUpload`. Usage metering has no disable switch. |
| `app.keploy.io:443`                                                                                                                        | Browser (Keploy Console) and Enterprise CLI (browser sign-in)                                                                                                                                 | Keploy Console UI and browser-based CLI device/OAuth sign-in                                                                                                                                                                                                                                                                                          | On when using the Console or browser sign-in                                                                                                                                                                  | Use API keys (`KEPLOY_API_KEY`) in CI to avoid interactive browser sign-in.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `telemetry.keploy.io:443`                                                                                                                  | `keploy-agent` (Kubernetes DaemonSet/sidecar and Linux VM `keploy-agent.service`), Enterprise CLI, and OSS CLI                                                                                | Startup and hourly `Ping` from Kubernetes and Linux VM agents; structured product analytics (`POST /analytics`) from the CLI                                                                                                                                                                                                                          | On                                                                                                                                                                                                            | Set `KEPLOY_DISABLETELE=true` or `DO_NOT_TRACK=1` (on `daemonset.extraEnv` in Kubernetes, `/etc/keploy/agent.env` + `sudo systemctl restart keploy-agent.service` on Linux VMs, CLI, and local agent), pass `--disable-tele`, or set `disableTele: true` in `keploy.yml`.                                                                                                                                                                                                                                    |
| Sentry (`:443`, build-time DSN)                                                                                                            | `keploy-agent` (Kubernetes and Linux VM `keploy-agent.service`), Enterprise CLI, and OSS CLI (`k8s-proxy`, `keploy-cp`, `keploy-replay-runner`, and `keploy-replay-helper` do not use Sentry) | Panic crash reports (stack trace, hostname, and up to the last 512 KiB of the process run log)                                                                                                                                                                                                                                                        | On when telemetry is on                                                                                                                                                                                       | Same opt-out switches as `telemetry.keploy.io` (`KEPLOY_DISABLETELE=true`, `DO_NOT_TRACK=1`, `--disable-tele`, or `disableTele: true`).                                                                                                                                                                                                                                                                                                                                                                      |
| Container image registry (`:443`, e.g., `registry-1.docker.io` and its bearer token host such as `auth.docker.io`, or your private mirror) | Kubernetes `k8s-proxy` and DaemonSet `keploy-agent`; Linux VM `dockerd` only if `KEPLOY_HELPER_ALLOW_PULL=true`                                                                               | In Kubernetes, `k8s-proxy` reads agent image manifests and config at startup and during updates, and DaemonSet self-update pulls verified binary layers by digest. On Linux VMs, `keploy-replay-helper` defaults to preloaded/local images only (`KEPLOY_HELPER_ALLOW_PULL=false`)                                                                    | On in Kubernetes; Off on Linux VMs                                                                                                                                                                            | In Kubernetes, mirror images into a private registry and point `proxy.keployAgentImage` (and registry override env vars) at it. On Linux VMs, keep `KEPLOY_HELPER_ALLOW_PULL=false` in `/etc/keploy-replay-helper/helper.env` or restrict `KEPLOY_HELPER_ALLOWED_REGISTRIES`.                                                                                                                                                                                                                                |
| `keploy.io:443` (`/ent/dl/...`)                                                                                                            | Enterprise CLI (including `keploy vm install` and `keploy vm upgrade`; `keploy-agent.service` skips auto-update)                                                                              | Hourly latest-release lookup (`latest/release.txt`) in every shell; verified binary download and auto-install in interactive/coding-agent sessions or with `KEPLOY_AUTO_UPDATE=1`; versioned Linux VM binary downloads (`/ent/dl/<VERSION>/linux-vm/linux_<arch>/`) during `keploy vm install` and `keploy vm upgrade --version`                      | Lookup on in every shell (skipped through self-hosted `k8s-proxy` or signed-out `keploy record --local`); install on in interactive/coding-agent sessions; VM downloads on unless `--artifacts-dir` is passed | Set `KEPLOY_DISABLE_AUTO_UPDATE=1` to stop CLI update lookups and downloads; pass `--artifacts-dir` (or `--download-base-url`) to `keploy vm install` and `keploy vm upgrade` for air-gapped hosts.                                                                                                                                                                                                                                                                                                          |
| `api.github.com:443`                                                                                                                       | OSS CLI                                                                                                                                                                                       | Latest-release lookup (`/repos/keploy/keploy/releases/latest`)                                                                                                                                                                                                                                                                                        | On during update checks                                                                                                                                                                                       | Use a pinned binary without running update checks.                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Customer OTLP collector (user-configured host/port)                                                                                        | `keploy-agent` (Kubernetes DaemonSet and Linux VM `keploy-agent.service`)                                                                                                                     | Optional OpenTelemetry trace spans                                                                                                                                                                                                                                                                                                                    | Off                                                                                                                                                                                                           | Active only when you set `OTEL_EXPORTER_OTLP_ENDPOINT` (in Helm values or `/etc/keploy/agent.env`); Keploy never receives these spans.                                                                                                                                                                                                                                                                                                                                                                       |

:::note No `telemetry.keploy.io` or Sentry calls from `k8s-proxy` or VM replay services
The `k8s-proxy` binary -- whether running as the Kubernetes control plane, standalone Linux VM `keploy-cp.service`, `keploy-replay-runner.service`, or `keploy-replay-helper.service` -- makes zero connections to `telemetry.keploy.io` and does not initialize Sentry. In Kubernetes, its Keploy-bound traffic goes only to `keploy.apiServerUrl` (`https://api.keploy.io` by default), plus container registry metadata lookups for the configured agent image. On Linux VMs, `keploy-cp.service` contacts only `KEPLOY_API_SERVER_URL` (no container registry lookups), and the replay services talk only to `keploy-cp` or local Unix sockets.
:::

## What `k8s-proxy` sends to `keploy.apiServerUrl`

By default, `keploy.apiServerUrl` is `https://api.keploy.io` (HTTPS, port `443`). `k8s-proxy` authenticates with its cluster access key and short-lived cluster JWT.

### Cluster authentication, initialization, and key rotation

Always on when `keploy.apiServerUrl` is configured.

| Endpoint                             | Trigger                                               | Fields sent                                                                                      |
| ------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `POST /cluster/login`                | Startup and proactive JWT refresh before expiry       | `access_key`                                                                                     |
| `POST /cluster/deployment-type/init` | Startup (retries until acknowledged)                  | `deployment_type` (`"self-hosted"`)                                                              |
| `POST /cluster/key-rotation`         | When an operator rotates the cluster's encryption key | `rotated_by_user_id`, `rotated_by_email`, `key_version`, `rotated_at` (never sends key material) |

### Heartbeats and feature flags

Always on when `keploy.apiServerUrl` is configured.

- **`POST /cluster/status`** (every 30 seconds, plus one final beat on graceful shutdown):
  - **Cluster identity and status:** `cluster_name`, `timestamp`, `status`, `ingress_url`, `version`, `chart_version`, `current_proxy_image`, `current_agent_image`, `metadata_backend` (`mongo` or `sql`), `capture_mode` (`daemonset` or `sidecar`), `tunnel_enabled` (`false` in self-hosted mode).
  - **Feature flag requests:** `want_smart_set`, `want_target_flags`, `header_noise_supported`.
  - **Encryption readiness:** `kms_available`, `kms_configured`, and (only when configured but unavailable) `kms_unavailable_code` — a closed machine-readable code such as `KEY_SECRET_MISSING` (never Secret names, key counts, or raw errors).
  - **Proxy lifecycle:** `restart_count`, `last_termination` (omitted if never restarted: `pod`, `reason`, `exit_code`, `signal`, `started_at`, `finished_at`, `cause`, a nested `stop` record, and up to 256 bytes of container termination `message`), `stop` (on graceful shutdown only: `pod`, `signal`, `at`, `by`, `cause`, `detail`, `phase`, `done`, `probe_at`), and `object_storage_warning` (non-fatal bucket-root warning if present).
  - **Certificate lifecycle metadata:** `ca_fingerprint`, `ca_not_after_unix`, `serving_cert_not_after_unix`, `ca_rotation_phase`, `ca_switch_at_unix`.
  - **Watch scope:** `watch_scope_reported`, `watch_scope_unreported_reason` (closed enum if unreadable), `watch_all_namespaces`, `watched_namespaces`, `watched_namespaces_truncated`, `watched_namespaces_total`, `argo_rollouts_enabled`.
  - **DaemonSet fleet status (DaemonSet mode only):** `desired`, `ready`, `updated`, `template_image`, `agent_fleet` (distinct agent image versions or digests and node counts, up to 32 entries), `reported_nodes`, `target_version`, `target_digest`, `observed_at`, or a closed `unreadable` reason (`forbidden`, `not_found`, `timeout`, `error`).
- **`GET /cluster/smart-set`** (on merge checks): sends only the cluster JWT to read the organization's Smart Tests flag.

### Usage metering (always on)

Usage metering is always on when `keploy.apiServerUrl` is configured and has **no disable switch**. `k8s-proxy` sends usage documents to `POST /usage/metrics` for recordings, replays, active session footprints, and proxy control-plane footprints. In self-hosted mode, `k8s-proxy` also relays CLI usage documents to `POST /usage/metrics` and `POST /integration/usage/metrics`.

:::caution Cleartext URL paths and raw error strings on the wire
For recording runs (`kind: "record"`), `k8s-proxy` sends recorded endpoint paths (`endpointKeys` — URL paths and gRPC method names, without query values, headers, or bodies) and raw recorder failure text (`failureReason`) over HTTPS to `POST /usage/metrics`. See the exact wire fields and server-side handling below.
:::

#### Common envelope fields (`POST /usage/metrics`)

Every usage document includes:

- `kind` (`record`, `replay`, `replay_run`, or `footprint`), `appId`, `clusterName` (when sent by the CLI), `namespace`, `deployment`, `pod`, `node`, `mode` (`daemonset` or `sidecar`), `phase` (`record`, `replay`, or `control-plane`), `source` (`k8s-proxy`, `cloud-replay`, or `test-command`), `agentVersion`, `trigger` (`auto`, `manual`, `ci`, or `judge`), `sessionId`, `runId`, `sampleSeq`, `windowStart`, `windowEnd`, `intervalSecond`, `final`, and `idempotencyKey`.
- For CI-triggered replays: `ci.provider` (CI provider enum only). `k8s-proxy` omits repository URLs, branch names, commit SHAs, pull request numbers, and actor identities, and the API server strips any other CI fields on ingest.

#### Recording metrics (`kind: "record"`)

`k8s-proxy` sends these snapshots periodically during a recording and once as a final snapshot when recording stops:

- **Counts and timing:** `testsRecorded`, `testSets`, `mocksTotal`, `mocksByKind`, `noiseCount`, `endpointCount`, `capturedBytes`, `durationSecond`, `status` (`recording`, `completed`, `empty`, or `failed`).
- **`endpointKeys` (cleartext URL paths and gRPC method names):**
  - **What goes on the wire:** The sorted list of recorded endpoint paths (HTTP URL paths and gRPC method names). `k8s-proxy` excludes request bodies, response bodies, headers, and query parameter values.
  - **Size caps:** Capped at **10,000 keys**, **1,024 bytes per key**, and **976 KiB** of encoded JSON (within the 1 MiB request body limit). If a recording exceeds any cap, `k8s-proxy` omits `endpointKeys` and sends `endpointCount` alone.
  - **How the API server handles `endpointKeys`:** On ingest, the API server deduplicates and sorts `endpointKeys` and aligns `endpointCount` to their count. The API server omits endpoint keys from list and per-app read queries and reads them only to compute distinct endpoint counts per application across runs.
- **`failureReason` (raw error text on the wire, closed enum on ingest):**
  - **What goes on the wire:** When a recording fails, `k8s-proxy` sends the recorder error text in `failureReason`.
  - **How the API server handles `failureReason`:** Before storing or displaying the document, the API server matches `failureReason` against a closed allowlist of operational and auto-replay failure codes (such as `pod_oom_killed`, `pod_start_failed`, `agent_unreachable`, `timeout`, and `mock_mismatch`). The API server replaces any free-form or unrecognized string with `"other"` and discards the raw text.

#### Replay metrics (`kind: "replay"` and `kind: "replay_run"`)

Sent on manual, CI, judge, and auto-replay runs:

- `testsRan`, `passed`, `failed`, `noisy`, `testSets`, `mocksConsumed`, `coverage` (percentage number only — no source file paths or coverage lines), `durationSecond`, `status`, `setAside`, and `setAsideByKind`. Replay usage documents do not include `failureReason`.

#### Footprint metrics (`kind: "footprint"`)

Sent every 30 seconds during active sessions and periodically for the `k8s-proxy` control plane itself:

- `nodesCovered`, `matchedPods`, `readyPods`, `sidecarCount`, `dsAgentCount`, `cpuReqMilli`, `cpuLimitMilli`, `ramReqBytes`, `ramLimitBytes`, `cpuUsedMilli`, `cpuUsedUsec`, `ramUsedBytes`, `diskReadBytes`, `diskWriteBytes`, `trafficBytes`, `networkRxBytes`, `networkTxBytes`, and captured artifact volume (`bytes`, `frames`, `framesDropped`).

#### Integration-test usage metering and cap checks

- **`POST /integration/usage/metrics`:** Relayed by `k8s-proxy` when the Enterprise CLI reports integration-test usage in self-hosted mode. Carries `appId`, `testsRan`, `mocksConsumed`, `source`, and `idempotencyKey`.
- **`GET /integration/usage/check`:** Checks plan usage allowances (optional `scope` query parameter; authenticated with the cluster JWT). Fails open if the API server is unreachable.

#### Server-side retention

Stored usage metric records on the API server do not have an automatic expiry (TTL) configured. Contact Keploy if you require a contractual retention commitment or data deletion.

### App directory mirror

- **`POST /query`** (`createApp` GraphQL mutation): When a recording starts in self-hosted mode, `k8s-proxy` first registers the app in your local metadata database and then asynchronously mirrors only the app's identity to the API server: `id`, `name` (`<namespace>.<deployment>`), `origin.type` (`"PROXY"`), `origin.clusterId`, `origin.clusterName`, `origin.namespace`, and `origin.deployment`.
- This lets the Console list your self-hosted apps without fanning out to every cluster. It sends no recorded traffic and never blocks recording if the API server is unreachable.

### Token authorization and authentication relays

When a browser session or CLI calls `k8s-proxy`, the proxy verifies credentials with `keploy.apiServerUrl` and caches results locally:

- **`POST /v1/authorize`:** Sends the caller's personal access token (`kep_...`) or workload-identity JWT as the bearer token along with `resource.type` (`"cluster"` or `"app"`), `resource.id`, `perAppScope`, and (for app checks) `clusterId` and `name` (`<namespace>/<deployment>`).
- **`POST /cluster/pat/validate`:** Fallback for older API servers that do not serve `/v1/authorize`, and used during PAT-to-shared-token exchange. Sends `pat` authenticated by the cluster JWT.
- **`POST /auth/apikey`:** When the Enterprise CLI authenticates through a self-hosted proxy (`/relay-auth`), `k8s-proxy` forwards `apikey` (the PAT) to verify validity and returns only the verdict and resolved identity (`cid`, `email`).

### Daily bug summary (default on, opt-out available)

- **`POST /cluster/bug-days`:** Runs about 1 minute after each `k8s-proxy` startup and then daily starting 6 hours after UTC midnight (plus up to 30 minutes of random spread) to feed the weekly bug summary email. Each cycle resends the last 14 finished days.
- **Fields sent:** `day` (`YYYY-MM-DD`) and per-app records containing `app` (app ID), `bugs` (integer count), and `bugPRs` (the first 16 bytes of an **unsalted** SHA-256 hash of each pull request's repository name and PR number). No test cases, request/response data, or plain-text repository names leave your cluster. Because the PR key hash is unsalted, someone who already knows a repository name and PR number can compute and match the key.
- **Disable daily bug summaries:** Install or upgrade the Helm chart with `--set bugSummary.enabled=false` (sets `KEPLOY_BUG_SUMMARY=false`).

### Feature-triggered pull request and reviewer lookups

These calls fire only when your team uses branch review workflows or CI-opened pull request branches in the Console:

| Endpoint                              | Trigger                                                                            | Fields sent                                  |
| ------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------- |
| `POST /cluster/branch-authors/lookup` | CI opens a pull request branch, or before a review decision on an unclaimed branch | Git `forge`, `login`, and provider user `id` |
| `POST /cluster/members/linked-github` | A user opens the review queue                                                      | `userId`                                     |
| `POST /cluster/branch-reviewers`      | Opening the reviewer picker on a branch                                            | `appId`, `requesterUserId`                   |
| `POST /cluster/members/lookup`        | Validating a reviewer or releasing open branches of departed organization members  | `userId`                                     |

### API-test generation and remote test execution jobs {#api-test-jobs}

`k8s-proxy` exposes `/agent/*` routes — including `POST /agent/run/{jobID}` and `POST /agent/recordATGSandbox` — for cloud-driven API-test generation (ATG) and remote integration-test execution jobs. `k8s-proxy` does not block these routes in self-hosted mode. If a user or integration triggers one of these jobs against a self-hosted cluster, `k8s-proxy` contacts `keploy.apiServerUrl`:

- **From `POST /agent/run/{jobID}`:** Fetches tasks from `GET /atg/requests/{jobID}` or `GET /atg/integration/requests/{jobID}`, then posts results back:
  - `POST /atg/response/{jobID}/{taskID}`: sends `reqId`, HTTP `status`, full response `headers`, full response `body`, dumped `requestHeaders` (with `Authorization` and `Cookie` headers redacted), and any `error`.
  - `POST /atg/integration/response/{jobID}/{taskID}`: sends `reqId`, `testSetId`, `testStepId`, `passed`, response `diff`, `error`, `noise`, and `mockMismatches` (expected and consumed mock names and kinds).
- **From `POST /agent/recordATGSandbox` (when a sandbox recording finishes its replay):**
  - `GET /atg/test-runs/{jobID}/passing-suites`: fetches passing suite IDs during re-records.
  - `POST /query` (`linkTestSetToSuite` GraphQL mutation): sends `testSuiteID`, `testSetID`, `testRunID`, and `steps` (step IDs along with mock names and kinds) to link the test set to an API test suite.

If your security policy forbids sending live response bodies, diffs, or mock names to `keploy.apiServerUrl`, do not run cloud API-test generation or sandbox jobs against your self-hosted cluster (or restrict access to `/agent/*`).

### Debug bundles

In self-hosted mode, `k8s-proxy` **never** auto-uploads debug bundles created during auto-replay or recording failures. Bundles remain in your local storage (7-day default retention, redacted before packaging).

A debug bundle leaves your network **only** when an operator explicitly shares it:

- Clicking **Share** in the Console or calling `k8s-proxy`'s share endpoints (`POST /autoreplay/debug-bundles/{bundleID}/share` or `POST /autoreplay/debug-bundles/share`), which causes `k8s-proxy` to upload the bundle to `keploy.apiServerUrl` via `POST /k8s-proxy/debug-bundles/upload` or `POST /k8s-proxy/debug-bundles/upload-batch`.
- Running `keploy cloud replay --share-debug-bundle` from CI.

### Container image registry metadata checks

At startup and during agent update or rollout compatibility checks, `k8s-proxy` queries the OCI/Docker registry hosting your configured agent image (`proxy.keployAgentImage`) to resolve image manifests and config metadata. For Docker Hub images, it connects to `registry-1.docker.io:443` and to the HTTPS bearer token host returned in the registry's `WWW-Authenticate` challenge (for example, `auth.docker.io:443`). Point `proxy.keployAgentImage` at a private mirror if your cluster cannot reach public registries.

## What `keploy-agent` sends from inside your cluster

In Kubernetes, both DaemonSet and sidecar pods run the `keploy-enterprise` binary (`agent` subcommand).

:::warning In-cluster `keploy-agent` telemetry and Sentry crash reporting default to on
The Helm chart does not set `KEPLOY_DISABLETELE` or `DO_NOT_TRACK` on DaemonSet or sidecar pods by default. With default settings:

- Each agent sends an anonymous `Ping` event (installation ID, OS, architecture, Keploy version, and edition) to `https://telemetry.keploy.io/analytics` at startup and once every hour.
- The `keploy-enterprise` container image includes a Sentry DSN. If an agent panics while telemetry is enabled, it sends a crash report to Sentry containing the stack trace, pod hostname, and up to the last **512 KiB** of the agent's own run log.
- In-cluster `agent` pods skip API-key login and do not send user identity (`KeployCLIConnected`) events.
  :::

### Disable in-cluster `keploy-agent` telemetry and crash reports

In DaemonSet mode, add `KEPLOY_DISABLETELE` and `DO_NOT_TRACK` to `daemonset.extraEnv` in your Helm values:

```yaml
daemonset:
  extraEnv:
    - name: KEPLOY_DISABLETELE
      value: "true"
    - name: DO_NOT_TRACK
      value: "1"
```

In sidecar mode (or as defense in depth for both modes), block egress from agent pods to `telemetry.keploy.io` and Sentry with a Kubernetes `NetworkPolicy` or egress firewall.

### DaemonSet self-update registry pulls

When an operator triggers an in-place DaemonSet agent update, each node agent pulls the target binary layer by digest from the configured container registry (using pod `imagePullSecrets` or configured registry overrides).

### Configure optional OpenTelemetry tracing (`keploy-agent`)

If you set `OTEL_EXPORTER_OTLP_ENDPOINT` on the DaemonSet agent, it exports OpenTelemetry trace spans (session ID, session kind, node name, target pod/container count, PID count, container name, resolver miss flag, and container lifecycle event type) exclusively to the collector URL you configure. When `OTEL_EXPORTER_OTLP_ENDPOINT` is unset, tracing uses a no-op provider and sends nothing.

## What a self-hosted Linux VM install sends

A self-hosted Linux VM install (`keploy vm install --self-hosted`) runs the same two binaries (`k8s-proxy` and `keploy-agent`) as Kubernetes, split across five systemd units. Your recorded traffic, dependency mocks, app bundles, sealed replay settings, SQL metadata, and object-storage artifacts stay on your VMs and storage.

### Linux VM services at a glance

| Service or command                                          | Binary and config file                                                                   | Outbound destinations outside your VM network                                                                                                                                                                                                                                                     | Opt-out or redirect                                                                                                                                                                                                       |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `keploy-cp.service`                                         | `/usr/bin/k8s-proxy` (`/etc/keploy-cp/cp.env`, `/etc/keploy-cp/self-hosted-storage.env`) | `KEPLOY_API_SERVER_URL` (`https://api.keploy.io` by default). Zero `telemetry.keploy.io`, zero Sentry, zero outbound tunnel, zero container registry calls.                                                                                                                                       | Pass `--api-server-url` (or edit `KEPLOY_API_SERVER_URL` in `/etc/keploy-cp/cp.env` and restart `keploy-cp.service`). Both `KEPLOY_ACCESS_KEY` and `KEPLOY_API_SERVER_URL` are required for `keploy-cp.service` to start. |
| `keploy-agent.service`                                      | `/usr/bin/keploy-agent agent` (`/etc/keploy/agent.env`)                                  | `telemetry.keploy.io:443` (`Ping`), Sentry (`:443`, panic crash reports), and optional customer `OTEL_EXPORTER_OTLP_ENDPOINT` (off by default). Capture traffic goes only to `keploy-cp` over CA-pinned HTTPS. Zero `api.keploy.io`, zero `keploy.io` auto-update, zero container registry calls. | Add `KEPLOY_DISABLETELE=true` and `DO_NOT_TRACK=1` to `/etc/keploy/agent.env` and run `sudo systemctl restart keploy-agent.service`.                                                                                      |
| `keploy-hold-guard.service`                                 | `/usr/bin/keploy-agent host-bootstrap --vm-mode --hold-guard`                            | None (zero network connections; exits before CLI telemetry or Sentry init).                                                                                                                                                                                                                       | None needed.                                                                                                                                                                                                              |
| `keploy-replay-runner.service`                              | `/usr/bin/k8s-proxy replay-runner --vm-mode` (`/etc/keploy-replay-runner/runner.env`)    | None outside your VM network. Connects only to `keploy-cp` (`KEPLOY_PLATFORM_URL`, CA-pinned HTTPS) and local `/run/keploy-replay-helper/helper.sock`. Zero `api.keploy.io`, zero `telemetry.keploy.io`, zero Sentry, zero container registry pulls.                                              | None needed.                                                                                                                                                                                                              |
| `keploy-replay-helper.service` and fenced replay containers | `/usr/bin/k8s-proxy replay-helper` (`/etc/keploy-replay-helper/helper.env`)              | None by default (`IPAddressDeny=any` and `RestrictAddressFamilies=AF_UNIX AF_NETLINK` on the helper; `KEPLOY_HELPER_ALLOW_PULL=false` uses preloaded/local images only; replay containers run on an `--internal` Docker bridge with egress blocked).                                              | Keep `KEPLOY_HELPER_ALLOW_PULL=false`, or restrict `KEPLOY_HELPER_ALLOWED_REGISTRIES` if enabling pulls.                                                                                                                  |
| `keploy vm install` / `keploy vm upgrade` CLI               | Enterprise CLI (`keploy` or `/usr/bin/keploy-agent`)                                     | `https://keploy.io/ent/dl/<VERSION>/linux-vm/linux_<arch>/` (`SHA256SUMS`, `keploy-agent`, `k8s-proxy`), plus standard Enterprise CLI telemetry (`telemetry.keploy.io`, Sentry) and auto-update lookup (`keploy.io/ent/dl/latest/release.txt`).                                                   | Pass `--artifacts-dir` (or `--download-base-url`) for air-gapped installs; pass `KEPLOY_DISABLETELE=true`, `DO_NOT_TRACK=1`, and `KEPLOY_DISABLE_AUTO_UPDATE=1` through `sudo`.                                           |

### `keploy-cp.service` (standalone Linux VM control plane)

`keploy vm install --self-hosted` writes `SELF_HOSTED=true`, `KEPLOY_ENABLE_TARGET_LINUX_VM=1`, and `KEPLOY_VM_STANDALONE=1` into `/etc/keploy-cp/cp.env`, keeps the outbound Keploy Cloud tunnel disabled (`tunnel_enabled: false`), and points `keploy-cp.service` at your SQL database and S3-compatible object storage via `/etc/keploy-cp/self-hosted-storage.env`.

Both `--access-key` / `--access-key-file` (`KEPLOY_ACCESS_KEY`) and `KEPLOY_API_SERVER_URL` (`https://api.keploy.io` by default, or `--api-server-url <URL>` for a self-hosted API server) are **required** for `keploy-cp.service` to start; `/usr/bin/k8s-proxy` exits at startup if either variable is empty.

`keploy-cp.service` makes **zero** connections to `telemetry.keploy.io`, does **not** initialize Sentry, and performs **zero** container image registry manifest checks. It sends the same core control-plane metadata to `KEPLOY_API_SERVER_URL` described under [What `k8s-proxy` sends to `keploy.apiServerUrl`](#what-k8s-proxy-sends-to-keployapiserverurl), with Linux VM-specific differences:

- **Cluster login and heartbeats:** `POST /cluster/login` (with proactive JWT refresh) and `POST /cluster/status` every 30 seconds (plus one final beat on graceful shutdown carrying the `stop` record) sending `cluster_name`, `timestamp`, `status`, `ingress_url` (empty unless `KEPLOY_INGRESS_URL` is set), `version`, `capture_mode` (`"sidecar"`), `current_agent_image` (defaults to `ghcr.io/keploy/keploy:latest`), `metadata_backend` (`sql`), `tunnel_enabled` (`false`), KMS readiness flags (`kms_available`, `kms_configured`, and `kms_unavailable_code` when applicable), feature-flag requests (`want_smart_set`, `want_target_flags`, `header_noise_supported`), watch-scope flags (`watch_scope_reported`, `watch_all_namespaces`), certificate metadata (`ca_fingerprint`, `ca_not_after_unix`, `serving_cert_not_after_unix`), and revocation epoch (`known_revocation_epoch`). Kubernetes-only heartbeat fields (`chart_version`, `current_proxy_image`, `daemonset` fleet status, `watched_namespaces`, `argo_rollouts_enabled`, and `object_storage_warning`) are omitted. `GET /cluster/smart-set` runs on merge checks.
- **Always-on usage metering (`POST /usage/metrics`):** Fires on VM recording completion (`kind: "record"`, including `endpointKeys` and raw `failureReason` sanitized to a closed enum on ingest, plus a final `kind: "footprint"` snapshot), on VM replay completion (`kind: "replay"` and `kind: "replay_run"`), and when relaying CLI usage (`POST /usage/metrics`, `POST /integration/usage/metrics`) or checking plan allowances (`GET /integration/usage/check`, fail-open if unreachable).
- **App directory mirror, auth, and opt-in features:** Best-effort async `POST /query` (`createApp`, with `namespace` set to the VM fleet and `deployment` set to the app name; never blocks recording if unreachable), caller token authorization (`POST /v1/authorize`, `/cluster/pat/validate`, and `/auth/apikey` for `/relay-auth`, including fenced replay auth relays), KMS key-rotation audit events (`POST /cluster/key-rotation`), feature-triggered PR/reviewer lookups if branch review workflows are used, `/agent/*` routes if triggered, and explicit operator debug-bundle shares (never auto-uploaded).
- **What standalone `keploy-cp.service` does NOT send:** Standalone Linux VM mode (`KEPLOY_VM_STANDALONE=1`) does **not** start the daily bug-summary loop (`POST /cluster/bug-days`), does **not** call `POST /cluster/deployment-type/init`, does **not** run the periodic control-plane footprint sampler, and does **not** query container registries for `proxy.keployAgentImage`. (If you instead connect Linux VMs to an in-cluster Kubernetes `k8s-proxy` Helm deployment, daily bug summaries and the other Kubernetes control-plane loops apply -- disable daily bug summaries with `--set bugSummary.enabled=false`. On standalone Linux VMs you can also set `KEPLOY_BUG_SUMMARY=false` in `/etc/keploy-cp/cp.env` and run `sudo systemctl restart keploy-cp.service` to keep daily bug summaries explicitly disabled.)

### `keploy-agent.service` and `keploy-hold-guard.service` (workload VM)

`keploy-agent.service` runs `/usr/bin/keploy-agent agent` on the workload VM and communicates with `keploy-cp` over CA-pinned HTTPS (`KEPLOY_K8S_PROXY_URL` and `KEPLOY_K8S_PROXY_CA_SHA256`). It makes **zero** calls to `api.keploy.io`, **zero** auto-update checks against `keploy.io` (the `agent` subcommand skips CLI auto-update), and **zero** container registry pulls.

:::warning Linux VM `keploy-agent.service` telemetry and Sentry crash reporting default to on
`keploy vm install` does not write `KEPLOY_DISABLETELE` or `DO_NOT_TRACK` into `/etc/keploy/agent.env`. With default settings:

- `keploy-agent.service` sends an anonymous `Ping` event (installation ID, OS, architecture, Keploy version, and edition) to `https://telemetry.keploy.io/analytics` at startup and once every hour. It skips API-key login and does not send user identity (`KeployCLIConnected`) events.
- If `keploy-agent.service` panics while telemetry is enabled, it sends a crash report to Sentry containing the stack trace, VM hostname, and up to the last **512 KiB** of the agent's own run log.

:::

To disable both `telemetry.keploy.io` pings and Sentry crash reports on VM 1, add both variables to `/etc/keploy/agent.env` and restart the agent:

```ini
KEPLOY_DISABLETELE=true
DO_NOT_TRACK=1
```

```bash
sudo systemctl restart keploy-agent.service
```

_(If your target application service already has open pooled database connections when you restart `keploy-agent.service`, restart that application service once afterward so pooled connections stay covered, or set these variables immediately after `keploy vm install` before the one-time app restart.)_

- **Optional OpenTelemetry tracing (`keploy-agent.service`):** Off by default. If you set `OTEL_EXPORTER_OTLP_ENDPOINT` in `/etc/keploy/agent.env`, `keploy-agent.service` exports trace spans exclusively to your configured collector; Keploy never receives them.
- **`keploy-hold-guard.service`:** Runs `/usr/bin/keploy-agent host-bootstrap --vm-mode --hold-guard` to renew the eBPF exec-hold safety lease and makes **zero** network connections.

### `keploy-replay-runner.service`, `keploy-replay-helper.service`, and fenced replay containers

- **`keploy-replay-runner.service`:** Runs `/usr/bin/k8s-proxy replay-runner --vm-mode` as unprivileged `keploy-runner` (zero capabilities, no `docker` group). Its only network traffic is outbound CA-pinned HTTPS to `keploy-cp` (`KEPLOY_PLATFORM_URL`) for job polling, heartbeats, test/mock/bundle fetches, result uploads, and the fenced container auth relay, plus local Unix-socket RPCs over `/run/keploy-replay-helper/helper.sock`. It makes **zero** calls to `api.keploy.io`, `telemetry.keploy.io`, Sentry, `keploy.io`, or container registries.
- **`keploy-replay-helper.service`:** Enforces `IPAddressDeny=any` and `RestrictAddressFamilies=AF_UNIX AF_NETLINK` in its systemd unit. It makes **zero** IP connections and communicates only over `/run/keploy-replay-helper/helper.sock`, `/var/run/docker.sock`, and netlink (`nft`/`iptables-nft`). With the default `KEPLOY_HELPER_ALLOW_PULL=false` in `/etc/keploy-replay-helper/helper.env`, Docker uses only preloaded local images or locally built app-bundle images (**zero** container registry pulls). Only if you explicitly set `KEPLOY_HELPER_ALLOW_PULL=true` and list exact registry hostnames in `KEPLOY_HELPER_ALLOWED_REGISTRIES` will `dockerd` pull replay images from those allowed registries.
- **Fenced replay containers:** Run on a dedicated `--internal` Docker bridge with outbound network egress blocked and `KEPLOY_DISABLE_AUTO_UPDATE=1` forced in `engine.env`. Inside the container, `keploy-agent` can reach only the per-job host-side auth relay on the bridge gateway IP (which forwards only `POST /relay-auth` and `POST /integration/usage/metrics` to `keploy-cp`, returning `409` for `/usage/metrics` and `403` for all other paths). Outbound egress to `telemetry.keploy.io`, Sentry, `api.keploy.io`, and external hosts is blocked.

### `keploy vm install` and `keploy vm upgrade` CLI downloads

- **Release artifact downloads:** By default, `keploy vm install` and `keploy vm upgrade --version <VER>` download `SHA256SUMS`, `keploy-agent`, and `k8s-proxy` over HTTPS from `https://keploy.io/ent/dl/<VERSION>/linux-vm/linux_<arch>/`. On air-gapped hosts, pass `--artifacts-dir <dir>` (containing `keploy-agent`, `k8s-proxy`, and `SHA256SUMS`) to install and upgrade with zero downloads from `keploy.io`, or pass `--download-base-url <https-url>` to point at an internal HTTPS mirror.
- **CLI telemetry and auto-update:** Because `keploy vm install`, `keploy vm upgrade`, and `keploy vm record` run through the Enterprise CLI, they follow the CLI telemetry and auto-update rules below unless disabled. Remember to pass opt-out environment variables across `sudo`, for example `sudo KEPLOY_DISABLETELE=true DO_NOT_TRACK=1 KEPLOY_DISABLE_AUTO_UPDATE=1 keploy vm install ...` (running `keploy-agent vm record ... --k8s-proxy-url ...` skips auto-update automatically).

## What the Keploy CLI sends (summary for developer machines and CI)

This section summarizes the main outbound connections the Keploy CLI makes on developer machines and CI runners, along with their opt-out switches.

### CLI sign-in, plan checks, recordings, and run reports

When you run the Enterprise CLI against Keploy Cloud (instead of a self-hosted `k8s-proxy`), the CLI contacts `api.keploy.io:443` (and `app.keploy.io:443` during browser sign-in):

- **Plan verification (`GET /subscription/plan`):** Runs on signed-in CLI commands to verify the session and read your organization's plan. Skipped when authenticating through a self-hosted `k8s-proxy` (`KEPLOY_K8S_PROXY_URL` / `--k8s-proxy-url`), or with `--local` when you are signed out (a signed-in `--local` run still makes this call).
- **Recordings and mock registry uploads:** When signed in to Keploy Cloud without `--local`, recordings upload recorded traffic (including any credentials captured unless obfuscated) to Keploy Cloud, and passing test sets upload mocks to Keploy's mock registry. For `keploy mock`, keep recordings on disk with `--local` or `mock.local: true` in `keploy.yml`; for `keploy record`, pass the `--local` flag (`mock.local: true` applies to `keploy mock` only). To disable automatic cloud mock uploads for passing sets, pass `--disableMockUpload` (`KEPLOY_DISABLE_MOCK_UPLOAD=true` or `KEPLOY_DISABLEMOCKUPLOAD=true`). See [Universal Mocker security and data](/docs/universal-mocker/security/) for the full local-vs-cloud CLI matrix.
- **Test run reports (`POST /v2/test/report`):** `keploy test` posts run reports to `<apiServerUrl>/v2/test/report`. Each report carries every test's HTTP or gRPC request, response, pass/fail result, and failure details, plus the command used (with detected secrets redacted), test counts, coverage, timestamps, user email, company ID, and CI metadata. When a Docker application halts or faults, or Keploy hits an internal error or can't complete or judge a test set, the report can also include up to 20 recent application log lines (`appLogs`). This upload is **on by default** with an API key, keyless CI sign-in, or SSO (SAML/OIDC) sign-in, and **off by default** for other browser sign-ins (OAuth). Self-hosted cluster replays send reports to your own `k8s-proxy` (`/k8s-proxy/report/multipart`) instead of Keploy Cloud. Disable report uploads with `--disableReportUpload` (or `test.disableReportUpload: true` in `keploy.yml`).

### Product telemetry (`https://telemetry.keploy.io/analytics`)

Both the Enterprise CLI and the open-source CLI send structured product telemetry to `https://telemetry.keploy.io/analytics` unless disabled:

- **Common fields:** `installationId` (derived from the OS machine ID; omitted when telemetry is disabled), `eventType`, `createdAt`, `os`, `arch`, `keploy_version`, `edition`, `producer` (`"cli"`), `schema`, `is_ci`, `ci_provider`, `git_repo` (host-less `owner/repo` slug for public git hosts only), `run_id`, `flow_id`, `client_install_id`, `invoker` (`shell`, `ci`, `vscode`, `agent`, or `other`), `agent` (detected coding agent or `none`), `agent_direct`, `shell`, and `onboarding_token` (a `kob_...` join token minted by the Console's install prompt, sent when `KEPLOY_ONBOARDING_TOKEN` is set or saved locally within the last 14 days to link a new install to its signed-up account before sign-in).
- **User identity on Enterprise CLI events:** When you sign in to the Enterprise CLI, **every** Enterprise `cli_*` event, `T1K8sSetupStep`, `KeployCLIConnected`, `KeployCLILoggedOut`, and the OSS-library events emitted by the Enterprise binary include `email`, `user_id`, `company_id`, `plan`, and `auth_method`. `KeployCLIAuthAbandoned` omits `email`, `user_id`, and `company_id`, though it still sends `onboarding_token` (when set or saved within the last 14 days) alongside `auth_path`, `reason`, and common fields.
- **Command and run events:** Command names (`cli_command`, `cli_record`, `cli_replay`, `cli_red`, `cli_skill_installed`, `cli_ui_start`, `cli_ui_finish`, `cli_ui_fail`, `T1K8sSetupStep`), allowlisted `flags`, `exit_code`, numeric test/mock counts by kind, durations, closed enum status or error codes, and (on OSS test-set events) the `test-set` name (for example, `test-set-0`).
- **Standalone local agent:** If a standalone local agent renews its session during a long-running local job, it sends `KeployCLIConnected` (with `email`, `user_id`, and `company_id`) unless `KEPLOY_DISABLETELE=true` or `DO_NOT_TRACK=1` is set.
- **Server-side schema enforcement:** `telemetry.keploy.io` enforces a strict schema allowlist (maximum 64 KiB body) with no free-text fields. The service drops unknown keys and values outside their declared enum or template on ingest. It accepts only public git hosts (`github.com`, `gitlab.com`, `bitbucket.org`, `codeberg.org`, `gitea.com`) as host-less `owner/repo` slugs and rejects private git host URLs and local paths.

### Crash reports (Sentry)

When telemetry is enabled, the Enterprise and OSS CLIs send panic crash reports (stack trace, machine hostname, and up to the last 512 KiB of the run log) to Sentry. Until the CLI reads your telemetry preference, it sends no crash reports.

### Disable CLI telemetry and crash reports

Use any one of these switches; any single opt-out covers both `telemetry.keploy.io` events and Sentry crash reports, and the CLI forwards the opt-out to the local agent it starts:

- Set `KEPLOY_DISABLETELE=true` in the environment.
- Set `DO_NOT_TRACK=1` in the environment.
- Pass `--disable-tele` on the command line.
- Set `disableTele: true` in `keploy.yml`.

### Direct CLI usage metering (`POST <apiServerUrl>/usage/metrics`)

When you run the Enterprise CLI directly against `apiServerUrl` (instead of relaying through a self-hosted `k8s-proxy`), the CLI posts usage documents directly to `POST <apiServerUrl>/usage/metrics` and `POST <apiServerUrl>/integration/usage/metrics`. For `keploy record`, this includes cleartext `endpointKeys` (subject to the same size caps and server-side handling described above). For replays, the CLI sends `clusterName` and `trigger` values (`auto`, `ci`, `judge`, or omitted for local manual runs).

### Release and auto-update checks

- **Enterprise CLI:** Looks up `https://keploy.io/ent/dl/latest/release.txt` (at most once per hour; once per 10 minutes after a failure) in **every** shell — including CI and non-interactive shells — unless skipped. Downloading and installing a newer binary from `https://keploy.io/ent/dl/...` happens only in interactive terminals, detected coding-agent sessions, or when `KEPLOY_AUTO_UPDATE=1` is set. Set `KEPLOY_DISABLE_AUTO_UPDATE=1` to stop both lookups and downloads. Runs that authenticate through a self-hosted `k8s-proxy` (`--k8s-proxy-auth`, `--k8s-proxy-url` / `KEPLOY_K8S_PROXY_URL`, or `cloud.k8sProxyAuth` / `cloud.k8sProxyUrl` in `keploy.yml`) and signed-out `keploy record --local` runs skip both lookups and downloads automatically.
- **OSS CLI:** Queries `https://api.github.com/repos/keploy/keploy/releases/latest` when checking for updates.

### Identified CLI API-test and event uploads

When you run authenticated Enterprise CLI API-test generation (ATG) or headless sandbox workflows against a Keploy API server, the CLI posts:

- **`POST <apiServerUrl>/event/metrics`:** Run event metrics carrying `id`, `createdAt`, `sessionId`, `appId`, `createdBy` (user email, user ID, and company ID), `module`, `action`, `ip`, and `eventDetails`.
- **API-test suite, run, report, and usage endpoints:** `PUT <apiServerUrl>/atg/test-suite`, `POST <apiServerUrl>/atg/testsuiteRun`, `POST <apiServerUrl>/atg/testsuiteReport`, and `POST <apiServerUrl>/atg/testUsage` (along with `/atg/usage/check-run-limit` and `/atg/usage/meter-aws`). `POST /atg/testsuiteReport` uploads the full suite run, including each step's URL, request headers and body, response headers and body, failures, and the user's email, user ID, and company ID.

## What stays inside your network

In a self-hosted Kubernetes or Linux VM Traffic Replay deployment:

- **Recorded test cases:** HTTP, GraphQL, and gRPC request headers, query parameter values, request bodies, response headers, and response bodies stay in your object storage and metadata database.
- **Recorded dependency mocks:** Database queries and results, cache calls, message queue frames, and outgoing HTTP/gRPC dependency payloads stay in your object storage.
- **Traffic Replay reports, diffs, and code coverage:** Traffic Replay test diffs, pass/fail details, and code-coverage path data stay in your cluster or VM network (`k8s-proxy` explicitly skips cloud code-coverage uploads when `selfHosted=true`). If you run cloud API-test generation or sandbox jobs against the cluster, see [API-test generation and remote test execution jobs](#api-test-jobs) above.
- **Recorded data, app bundles, sealed VM settings, and encryption keys:** Everything Keploy records, including any secrets in it, stays in your network; KMS encryption keys, Linux VM app bundles, and sealed `/etc/keploy-cp/app-env/<app>.settings.json` files never leave it.
- **Debug bundles:** Stay in your local storage unless an operator explicitly shares them.
- **Application logs and OpenTelemetry traces:** Your application logs stay in your cluster or VM network (note that `keploy-agent`'s own log tail up to 512 KiB can be attached to a Sentry crash report if the agent panics with telemetry enabled). OpenTelemetry traces go only to your own `OTEL_EXPORTER_OTLP_ENDPOINT` when configured.

## Related

- [Self-hosted install](/traffic-replay/connect-cluster/self-hosted/): Kubernetes Helm values, Linux VM `--self-hosted` setup, database, and object storage.
- [Linux VM live record and replay](/traffic-replay/connect-cluster/linux-vm/): two-binary Linux VM architecture, standalone install, and upgrades.
- [Security and data](/traffic-replay/security/): capture mode permissions, RBAC, auto-replay isolation, and secret masking.
- [Universal Mocker security and data](/docs/universal-mocker/security/): what the CLI uploads or keeps local on developer machines and CI runners.
- [Connect a cluster](/traffic-replay/connect-cluster/#choose-where-the-data-lives): Keploy Cloud vs self-hosted overview.
- [CLI telemetry opt-out](/keploy-explained/common-errors/#telemetry): quick reference for disabling CLI telemetry.
