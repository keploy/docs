---
id: cloud-replay
title: Cloud replay command guide
sidebar_label: Cloud replay command
description: "How keploy cloud replay behaves: app and cluster selection, Keploy Cloud vs self-hosted, signing in through the k8s-proxy, replaying in the cluster or on your machine, choosing what to replay, Keploy branches, and the defaults that differ, with examples."
tags:
  - K8s
  - cloud replay
  - CLI
  - flags
  - self-hosted
keywords:
  - keploy cloud replay
  - cloud replay flags
  - k8s-proxy-url
  - k8s-proxy ingress
  - release-tag
  - trigger replay
  - smart-set
  - self-hosted replay
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

## Overview

`keploy cloud replay` runs an application's cloud-stored test cases against a running deployment and reports pass or fail per test set. This page explains how the command behaves. It is the command CI pipelines use to gate pull requests and the command developers use to check a [Keploy branch](/docs/traffic-replay/how-it-works/#4-check-every-pull-request) before they ask for review. Every flag is in the [`keploy cloud` reference](/docs/traffic-replay/cli-keploy-cloud/#keploy-cloud-replay).

```bash
keploy cloud replay --app <namespace>.<deployment> [flags]
```

Three axes determine how a run behaves:

- **Where the replay runs:** locally on your machine (the default) or inside the cluster (`--trigger`). See [Trigger vs local replay](#trigger-vs-local-replay).
- **Where the test data and cluster live:** **Keploy Cloud** (tests and mocks are downloaded from Keploy Cloud) or **self-hosted** (they're downloaded from your cluster's k8s-proxy ingress; self-hosted needs Enterprise or an Enterprise Trial — [book a call](https://calendar.app.google/cXVaj6hbMUjvmrnt9)). Keploy knows which from the cluster you select; some flags (notably [`--k8s-proxy-url`](#--k8s-proxy-url)) apply only to self-hosted clusters.
- **How the CLI authenticates:** directly with Keploy Cloud (the default), or **through the k8s-proxy** for offline/air-gapped self-hosted CI (set `--k8s-proxy-url`, which turns this mode on). See [Authenticating through the k8s-proxy](#authenticating-through-the-k8s-proxy).

:::tip
Every flag is also available via `keploy cloud replay --help`. Run with `--debug` to see which ingress URL, cluster, and branch a run resolved to.
:::

## Quick examples

```bash
# Local replay against a Keploy Cloud app, latest release
keploy cloud replay --app prod.orders

# Local replay scoped to a Keploy branch (developer pre-PR check)
keploy cloud replay --app prod.orders --branch-name "$(git rev-parse --abbrev-ref HEAD)"

# Replay only a specific release's test sets
keploy cloud replay --app prod.orders --release-tag docker.io/acme/orders:1.4.2

# Self-hosted via the k8s-proxy: --k8s-proxy-url targets an explicit ingress AND
# authenticates through the proxy (no direct route to Keploy Cloud needed), so no --k8s-proxy-auth is required
export KEPLOY_API_KEY=kep_xxxxxxxx
keploy cloud replay --app prod.orders --cluster my-cluster \
  --k8s-proxy-url https://keploy-proxy.my-cluster.internal

# In-cluster (trigger) replay of the smart set
keploy cloud replay --app prod.orders --cluster my-cluster --trigger --replay-source smart-set
```

---

## App and cluster selection

| Flag           | Default              | Required    | Description                                                                                                                                                                                                |
| -------------- | -------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--app`        | none                 | **Yes**     | App identity. Use `namespace.deployment` for k8s/proxy apps (e.g. `prod.orders`). When `--namespace`/`--deployment` are omitted they are derived from this value.                                          |
| `--cluster`    | none                 | Conditional | Name of the Keploy-registered k8s cluster. Optional when exactly one cluster is actively heart-beating; **required** when more than one active cluster exists or when none is heart-beating (self-hosted). |
| `--namespace`  | derived from `--app` | Conditional | Kubernetes namespace. Required when `--trigger` is set and it can't be derived from `--app`.                                                                                                               |
| `--deployment` | derived from `--app` | No          | Kubernetes deployment name. Derived from `--app` when omitted.                                                                                                                                             |

The `--app` value `prod.orders` is split on the first `.`: `prod` is the namespace and `orders` is the deployment. Pass `--namespace`/`--deployment` explicitly when your names contain dots or when you want to override the derivation.

```bash
# Shorthand: namespace and deployment are derived from --app
keploy cloud replay --app prod.orders

# Whole identity spelled out: use when a name contains a dot, or to be explicit under --trigger
keploy cloud replay --app prod.orders --namespace prod --deployment orders --cluster my-cluster
```

---

## Self-hosted ingress targeting

:::note Enterprise plan
Self-hosted needs Enterprise or an Enterprise Trial; [book a call](https://calendar.app.google/cXVaj6hbMUjvmrnt9).
:::

### `--k8s-proxy-url`

**Self-hosted only.** The k8s-proxy ingress URL to target directly, e.g. `https://keploy-proxy.my-cluster.internal`.

```bash
keploy cloud replay --app prod.orders --cluster my-cluster \
  --k8s-proxy-url https://keploy-proxy.my-cluster.internal
```

:::note
Setting `--k8s-proxy-url` also switches the run into **auth-through-proxy mode**: the CLI authenticates your API key through the proxy and makes no direct calls to Keploy Cloud. You therefore don't pass `--k8s-proxy-auth` separately (the URL turns it on). See [Authenticating through the k8s-proxy](#authenticating-through-the-k8s-proxy) for what that entails (API key required, `--cluster` name, RBAC, TLS).
:::

By default, a self-hosted cloud replay discovers the k8s-proxy ingress from the selected cluster's **latest heartbeat**. `--k8s-proxy-url` makes that endpoint explicit and overridable: when set, it **overrides** the heartbeat-inferred ingress URL for every k8s-proxy call the run makes (fetching test sets, mocks and mappings, and, under `--trigger`, starting the in-cluster replay and streaming its status).

Reach for it when:

- The ingress address reported by the heartbeat is wrong or unreachable from where you run the CLI (split-horizon DNS, a bastion/port-forward, a freshly changed ingress host).
- You want runs to be reproducible and independent of cluster heartbeat state.

Rules and behaviour:

- Must be an **absolute `http://` or `https://` URL with a host**. Malformed values are rejected up front, before any cluster work, with a clear error. A trailing slash is trimmed automatically.
- Applies to **self-hosted clusters only**. For a Keploy Cloud cluster the value is ignored (the replay talks to Keploy Cloud directly) and the CLI logs a warning so the flag is never silently dropped.
- Because it enters auth-through-proxy mode, the run **skips the cluster-list lookup** and talks to the proxy directly, so the cluster need not be actively heart-beating, but it must still be **registered**: pass the `--cluster` name the app was recorded under.
- Can also be set in `keploy.yml` as `cloud.k8sProxyUrl`.

```yaml
# keploy.yml
cloud:
  k8sProxyUrl: https://keploy-proxy.my-cluster.internal
```

---

## Authenticating through the k8s-proxy

**Self-hosted only.** An additive, opt-in authentication mode for CI runners and boxes that can reach **only** the k8s-proxy, with no direct route to Keploy Cloud and no internet. When enabled, the CLI authenticates your API key **through** the k8s-proxy, which checks it with Keploy Cloud on your behalf, and then makes no other direct call to Keploy Cloud for the rest of the run.

The two are related but conceptually distinct: [`--k8s-proxy-url`](#--k8s-proxy-url) chooses _which ingress the data plane targets_, while auth mode changes _how the CLI authenticates and which control-plane calls it makes_. In practice you just set the URL and auth mode comes on with it, so you rarely pass `--k8s-proxy-auth` yourself.

### Log in once on your own machine

On a machine you work from, save the login once instead of exporting `KEPLOY_API_KEY` and `KEPLOY_K8S_PROXY_URL` in every shell:

```bash
keploy login --k8s-proxy-url https://K8S_PROXY_HOST --api-key kep_xxxxxxxx
```

Replace `K8S_PROXY_HOST` with your k8s-proxy's ingress host name.

The CLI checks the key at that proxy and, only if the proxy accepts it, saves the key and the URL in `~/.keploy/cred.yaml` (on Windows, `.keploy\cred.yaml` in your home folder: `%HOMEDRIVE%%HOMEPATH%`, or `%USERPROFILE%` when those are not set). Only you can read the file: it is mode `0600` on Linux and macOS, and has an owner-only ACL on Windows. A login the proxy refuses saves nothing. Without `--api-key`, `KEPLOY_API_KEY` or a saved key, `keploy login` asks for the key when you run it in a terminal, and does not show it as you type.

Every later command on that machine finds both there, so `keploy cloud replay` and the other commands run with neither variable set. A saved login turns k8s-proxy-auth mode on for every command: pass `--k8s-proxy-auth=false` to leave it off for one run, or run `keploy logout` to remove the saved key and URL.

`keploy login --show` prints the API key (its last 4 characters only) and the proxy URL a command uses, and where each one comes from: a flag, an environment variable, `keploy.yml`, or the saved login. It also says whether k8s-proxy-auth mode is on, and what turned it on or off. It makes no network call.

If you already export both variables, a command you run in a terminal runs as before and, once it has finished successfully, offers once to keep them: `Save the API key and k8s-proxy URL to ~/.keploy for next time? [Y/n]`. Your answer is remembered for that key and URL, so you are not asked again; a different key or URL asks again. The question waits 10 seconds at most: with no answer nothing is saved, and the next command asks again. The answer never changes the command's exit code. A run in CI never asks and never saves, even when the runner gives it a terminal (any CI variable, such as `CI`, `GITHUB_ACTIONS`, `GITLAB_CI` or `JENKINS_URL`, is enough), and neither does a run without a terminal (a script, an editor extension that runs the CLI) or one you sent to the background (`&`). If you move a run to the background while the question waits (Ctrl-Z, then `bg`), it stops waiting at once and saves nothing, so the question never holds a run in the background. Only what you type after the question answers it: an Enter pressed while the command was still running does not.

Keep the environment variables in CI: a runner has no saved login, and the variables come from its secrets.

### Enabling it

| Input                         | Flag               | Environment variable         | keploy.yml                 |
| ----------------------------- | ------------------ | ---------------------------- | -------------------------- |
| k8s-proxy ingress URL         | `--k8s-proxy-url`  | `KEPLOY_K8S_PROXY_URL`       | `cloud.k8sProxyUrl`        |
| API key                       | `--api-key`        | `KEPLOY_API_KEY`             | none                       |
| Turn the mode on _(optional)_ | `--k8s-proxy-auth` | `KEPLOY_K8S_PROXY_AUTH=true` | `cloud.k8sProxyAuth: true` |

A [saved login](#log-in-once-on-your-own-machine) gives both the URL and the API key. When more than one source gives a value, the flag wins, then the environment variable, then `keploy.yml`, then the saved login.

Only two inputs are required: a proxy URL to reach and an API key to authenticate. **Setting the proxy URL enables the mode automatically**, so `--k8s-proxy-auth` is optional; pass it (or `KEPLOY_K8S_PROXY_AUTH=true`) only to be explicit. Generate the API key from **Settings → API Keys** in the Console.

```bash
export KEPLOY_API_KEY=kep_xxxxxxxx
export KEPLOY_TLS_SKIP_VERIFY=true
keploy cloud replay \
  --k8s-proxy-url https://localhost:8085 \
  --app APP \
  --cluster CLUSTER_NAME \
  --delay 10
```

Replace `APP` with the app as `namespace.deployment`, such as `shop.orders`, and `CLUSTER_NAME` with the cluster's name in Keploy. Leave out `--test-sets`: Keploy then replays the full default range back to the app's replay baseline. [Test source selection](#test-source-selection) shows how to pick a subset.

Notice there is no `--k8s-proxy-auth` flag here: **setting `--k8s-proxy-url` turns k8s-proxy-auth mode on automatically**, so the URL alone enables it. `KEPLOY_API_KEY` (the API key) and `KEPLOY_TLS_SKIP_VERIFY` (needed when the proxy serves a [self-signed cert](#tls-to-a-self-signed-proxy)) are set as **environment variables**, while `--k8s-proxy-url` and the rest are passed as **flags**. Each input has both a flag and an environment-variable form (see the table above); when both are set, the flag wins.

The proxy URL can also be supplied as an environment variable, `KEPLOY_K8S_PROXY_URL`, which is handy in CI where it sits alongside the other secrets and config:

```bash
export KEPLOY_API_KEY=kep_xxxxxxxx
export KEPLOY_TLS_SKIP_VERIFY=true
export KEPLOY_K8S_PROXY_URL=https://localhost:8085
keploy cloud replay \
  --app APP \
  --cluster CLUSTER_NAME \
  --delay 10
```

To be explicit you can still pass `--k8s-proxy-auth` (or `KEPLOY_K8S_PROXY_AUTH=true`), but it is redundant whenever a proxy URL is set.

### What it does

- Authenticates by sending your API key to the proxy, which checks it with Keploy Cloud and returns only the verdict. The CLI never contacts Keploy Cloud directly.
- Forces the run into **self-hosted** mode: it skips the cluster-list lookup and targets the proxy ingress directly. Because of this, a `--cluster` name is needed (see below).
- **Skips** every step that would otherwise call Keploy Cloud directly and hang offline: the API key exchange, the role and plan checks, the usage check, the update check, and the debug-bundle upload at the end of the run. Authorization is still enforced server-side by the proxy's RBAC on every request.

### TLS to a self-signed proxy

Self-hosted proxies commonly serve a self-signed certificate. Every call `keploy cloud replay` makes to the proxy verifies its certificate: the auth preflight, the in-cluster replay start, the test-case, mock and mapping downloads, the test report upload and, when the run authenticates through the proxy, the usage reports. A self-hosted run on a normal login sends its downloads and its report to the proxy too, so these settings apply to it as well. If any of them fails with `certificate signed by unknown authority`, trust the proxy's CA or skip verification:

```bash
# Option A: keep verification on by trusting the proxy's CA
export KEPLOY_K8S_PROXY_CA_PATH=/path/to/proxy-ca.pem

# Option B: skip verification for the proxy
export KEPLOY_K8S_PROXY_INSECURE_SKIP_VERIFY=true
```

The CLI reads these settings in this order and stops at the first one that decides:

1. `KEPLOY_K8S_PROXY_INSECURE_SKIP_VERIFY`: `true` (or `1`, `yes`, `on`) skips verification. `false` (or `0`, `no`, `off`) keeps it on, against the `KEPLOY_K8S_PROXY_CA_PATH` bundle if one is set, even when `KEPLOY_TLS_SKIP_VERIFY` is set. Any other value is ignored, and the CLI moves to the next setting.
2. `KEPLOY_K8S_PROXY_CA_PATH`: any value keeps verification on, against that CA bundle. If the file can't be read or holds no PEM certificate, the CLI logs a warning and verifies against the system's trusted roots. It never falls back to skipping.
3. `KEPLOY_TLS_SKIP_VERIFY=true` (or `1`, `yes`, `on`): skip verification. Any other value counts as not set. It still works, but it isn't scoped to the proxy.
4. Otherwise: verify against the system's trusted roots. On Linux, `SSL_CERT_FILE` can point those at the proxy's CA.

### `--cluster` in this mode

Since the mode skips the cluster-list lookup, pass `--cluster <name>` where `<name>` is the cluster the app was **registered/recorded under** (the deployment's `KEPLOY_CLUSTER_NAME`). The CLI adopts it automatically from the app's record when you omit it; a **wrong** name resolves zero apps (`app <ns>.<dep> not found for the cluster <name>`).

### Permissions

- **Local replay** (no `--trigger`) needs a key with **read + write**, enough to fetch tests and upload the report.
- **In-cluster replay** (`--trigger`) starts an orchestrated replay via the proxy's `/test/start`, which requires the admin-tier `replay:start` permission (or the `ci` scope). Under `KEPLOY_RBAC_MODE=enforce`, a key without it is rejected.

---

## Trigger vs local replay

By default the replay runs **on your machine**: the CLI downloads the test cases and mocks and replays them against the app there. With `--trigger`, it runs **inside the cluster**: the CLI asks k8s-proxy to start a replay job and streams its status.

- **Local replay (default):** best for developer pre-PR validation and CI gating. Supports branch-scoped runs ([`--branch-name`](#branch-overlay-selection) etc.).
- **In-cluster replay (`--trigger`):** runs the replay as a job in the cluster, reusing the deployment's own networking. `--branch-name` replays a Keploy branch in the cluster; this needs a recent k8s-proxy, and an older one refuses the run and says so. To validate a branch on your machine instead, drop `--trigger`.

A `--trigger` run uses the deployment's saved auto-replay settings, the same ones a local cloud replay reads. Only `--delay`, `--api-timeout`, `--mongo-password`, `--envs`, `--freezeTime` and `--channel-binding-shim` given on the command line replace a saved value, for that run only. The same settings given through a `KEPLOY_` variable or `keploy.yml` do not.

---

## Test source selection

By default, replay runs the full default range back to the app's replay baseline. Four flags change that:

- **Another source.** `--replay-source smart-set` replays the app's [smart test set](/docs/traffic-replay/record-traffic/record-config/#smart-test-set) (one copy of each distinct request across all recordings) instead of the test sets of the latest releases. It needs **Smart test set** turned on for the app.
- **One release.** `--release-tag` replays only the test sets recorded for one release. Give the full image reference, such as `docker.io/org/app:1.2.3`: a bare tag like `1.2.3` matches every image that carries that tag.
- **Some test sets or test cases.** `--test-sets "test-set-1, test-set-2"` limits the run to those sets, and `--test-sets "test-set-1:testCaseA testCaseB"` to those test cases. With `--trigger` on the smart test set, it's ignored: the whole set is replayed.
- **What's already on disk.** `--useLocalTests` uses the test sets, tests and mocks on your disk instead of downloading them. `--useLocalMock` uses only the local mocks, and still downloads the test cases.

---

## Branch overlay selection

Cloud replay can run against a [Keploy branch](/docs/traffic-replay/how-it-works/#4-check-every-pull-request) instead of `main`. The three **overlay** flags, `--branch-name`, `--branch-id` and `--create-branch`, are **mutually exclusive**; pass at most one. `--branch` is separate: it is the legacy CI-derived test-data branch name (auto-detected from the CI environment), and `--branch-name` overrides it when both are present. With no overlay flag set, the run targets `main` (the default). With `--trigger`, branch flags need a recent k8s-proxy (see [Trigger vs local replay](#trigger-vs-local-replay)).

`--branch-name` takes a Keploy branch's name (the usual choice in CI and on your machine: pass your git branch's name), `--branch-id` takes its UUID, and `--create-branch` creates a branch with that name and replays on it.

```bash
keploy cloud replay --app prod.orders --branch-name "$(git rev-parse --abbrev-ref HEAD)"
```

---

## Pull request pipelines

In a pull-request pipeline, cloud replay finds or creates the pull request's own Keploy branch when you pass no branch flag. See [Run on every pull request](/docs/traffic-replay/run-in-ci/) for the whole flow.

The flags that change this (`--no-auto-branch`, `--no-branch-catchup`, `--require-approval`, `--approval-timeout`, `--base-branch`, `--allow-stale-branch`) are explained in [Flags you'll reach for](/docs/traffic-replay/run-in-ci/#flags-youll-reach-for). `KEPLOY_AUTO_BRANCH=false` and `KEPLOY_APPROVAL_TIMEOUT` set the same defaults for every run.

---

## Defaults that differ for cloud replay

Cloud replay is the command that checks pull requests, so a few defaults differ from `keploy test`:

- **`--strict-failure` is on.** A test whose response differs is marked **FAILED** even when the mocks it used also differ from the recorded mapping. With `--strict-failure=false` (or `test.strictFailure: false` in `keploy.yml`), such a test is marked **OBSOLETE** instead.
- **Mapping stays on.** Leave `--disable-mapping` off, so the diff between each test and its mocks is there when you look into a failure.
- **`--freezeTime` is on,** so time-sensitive responses match. See [Time freezing](/docs/traffic-replay/auto-replay/time-freezing/).
- **`--delay` is 5 seconds:** how long the replay waits for the app to start before the first request.
- **`--image`** defaults to the image in the deployment's manifest.
- **Mocks are not uploaded back** (`--disableMockUpload` is on): a replay uses mocks, it doesn't record them.
- **The report is uploaded** (`--disableReportUpload` is off), so the run shows up in the Console. A session signed in through the browser turns the upload off unless you pass the flag yourself.
- **No debug bundle is built** unless you ask: `--save-debug-bundle` saves one as a zip in `--debug-bundle-dir` (`~/.keploy/debug-bundles`), `--share-debug-bundle` also sends it to Keploy, and `--disable-debug-bundle` collects no debug evidence at all.

Every other flag, with its default, is in the [`keploy cloud replay` reference](/docs/traffic-replay/cli-keploy-cloud/#keploy-cloud-replay).

If the test report upload still fails after its retries, `keploy cloud replay` exits with a non-zero code, on Keploy Cloud and self-hosted alike, even when every test passed: a run whose report is lost would otherwise read as a pass that nobody can see on the Console. The error starts with `the test report of this run was not uploaded to Keploy` and names the cause. Check the network path to Keploy (or to the k8s-proxy on a self-hosted run), your API key, and, for a proxy with a self-signed certificate, [its TLS settings](#tls-to-a-self-signed-proxy), then rerun the command. A run with `--disableReportUpload` sends no report, so its exit code is its tests' verdict alone.

---

## CI metadata overrides

These take precedence over values auto-detected from the CI provider's environment. Set them when running outside a recognised CI environment or to correct auto-detected values.

The flags are `--ci-provider`, `--ci-branch`, `--ci-commit-sha`, `--ci-repository`, `--ci-pr-number`, `--ci-pr-source-branch`, `--ci-pr-target-branch`, `--ci-trigger-actor` and `--ci-pipeline-url`. Each is described in the [reference](/docs/traffic-replay/cli-keploy-cloud/#keploy-cloud-replay).

---

## Keploy Cloud vs self-hosted at a glance {#saas-vs-self-hosted-at-a-glance}

| Concern                     | Keploy Cloud                                   | Self-hosted (k8s-proxy)                                                          |
| --------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------- |
| Where test assets come from | Keploy Cloud                                   | In-cluster k8s-proxy ingress                                                     |
| `--cluster`                 | Optional (single active cluster auto-selected) | Recommended/required; cluster must be registered and active                      |
| `--k8s-proxy-url`           | Ignored (warned)                               | **Honored**: overrides the ingress URL _and_ switches on auth-through-proxy mode |
| `--k8s-proxy-auth`          | N/A                                            | Optional, implied by `--k8s-proxy-url`; pass only to be explicit                 |
| Auth to the data plane      | Keploy Cloud token                             | Your API key, checked by the k8s-proxy                                           |
| Test report upload          | Keploy Cloud                                   | k8s-proxy ingress (proxy DB), authenticated with your API key                    |

---

## Troubleshooting self-hosted replay

Local (non-`--trigger`) self-hosted replay boots the app **and** the Keploy eBPF agent locally via docker-compose, so it has a few environment prerequisites the Keploy Cloud path doesn't. The failures below are the common ones, with fixes:

| Symptom                                                          | Cause                                                                                                            | Fix                                                                                                                                                                                 |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `… certificate signed by unknown authority`                      | Proxy serves a self-signed cert (seen on the auth preflight, a download or the report upload)                    | `export KEPLOY_K8S_PROXY_CA_PATH=<ca.pem>`, or `export KEPLOY_K8S_PROXY_INSECURE_SKIP_VERIFY=true` to skip verification ([TLS to a self-signed proxy](#tls-to-a-self-signed-proxy)) |
| `the test report of this run was not uploaded to Keploy`         | The report upload failed after its retries; the run exits non-zero even when every test passed                   | Fix the cause the error names (network, API key, or the proxy's certificate), then rerun                                                                                            |
| `failed to get test sets: unexpected status code: 400`           | Empty `clusterName` sent to the proxy                                                                            | Pass `--cluster <name>` (the app's registered cluster)                                                                                                                              |
| `app <ns>.<dep> not found for the cluster <name>`                | `--cluster` doesn't match the app's recorded cluster                                                             | Use the exact `KEPLOY_CLUSTER_NAME` the app was recorded under                                                                                                                      |
| `blob not found` / `…/mocks.bin not found`                       | The mock blob isn't in the proxy's object store (e.g. the store was reset after recording)                       | Re-record the test set; keep the metadata DB and object store lifecycles in sync                                                                                                    |
| `sysctl: executable file not found in $PATH`                     | The privileged (sudo) re-exec stripped `/usr/sbin`/`/sbin` from `PATH`                                           | Handled by the CLI automatically; on older versions `export PATH="$PATH:/usr/sbin:/sbin"`                                                                                           |
| `pull access denied for <app-image>`                             | The app image lives only in the cluster, not the local docker daemon                                             | Load it locally, pass `--image <local-tag>`, or use `--trigger` (in-cluster)                                                                                                        |
| `manifest for keploy/enterprise:v<ver> not found`                | The eBPF agent image tag derived from the CLI version isn't published (a dev build resolves to `v<version>-dev`) | Use a release binary, or make that tag resolvable to the local docker daemon                                                                                                        |
| `connection reset by peer` → `ACTUAL STATUS 0` on the first test | The app wasn't listening yet when the first request fired                                                        | Raise `--delay` (e.g. `--delay 20`) for slow-starting apps (JVM, etc.)                                                                                                              |
| `no matching mock found for POST /v1/logs` (or similar)          | The app exports OpenTelemetry/telemetry to a collector that wasn't mocked                                        | Disable telemetry export for the replay, add the endpoint to `test.globalNoise`, or re-record                                                                                       |

:::tip
For a cluster-deployed app, in-cluster replay (`--trigger --namespace <ns>`) sidesteps the local docker/image/eBPF prerequisites entirely: it replays where the app and its dependencies already run. It needs a key with `replay:start` (admin-tier or the `ci` scope).
:::

---

## Related pages

- [Review test changes](/docs/traffic-replay/review-test-changes/): Keploy branches, triage and review.
- [Run on every pull request](/docs/traffic-replay/run-in-ci/): the CI step.
- [Connect a cluster](/docs/traffic-replay/connect-cluster/): install k8s-proxy with Helm.
- [Smart test set](/docs/traffic-replay/record-traffic/record-config/#smart-test-set): what `--replay-source smart-set` replays.
