---
id: integration-tests
title: Traffic Replay in CI/CD
sidebar_label: Traffic Replay
pagination_label: Traffic Replay in CI/CD
description: Run Keploy Traffic Replay (Cloud Replay) in GitHub Actions, GitLab CI, and Jenkins for both Keploy Cloud and self-hosted clusters.
keywords:
  - keploy traffic replay ci
  - keploy cloud replay ci
  - integration tests ci
  - keploy ci setup t1
---

Replay recorded Traffic Replay test sets against your service in CI using `keploy cloud replay`.

:::note Supported CI providers and plan requirement

- **Supported out of the box:** **GitHub Actions** and **Jenkins** support both PR-image build replay (default) and post-deploy in-cluster replay (`--mode trigger`). **GitLab CI** supports post-deploy in-cluster replay (`--mode trigger`). Out-of-the-box GitLab CI and Jenkins support requires Enterprise CLI **`>= v3.13.24`** (`v3.13.22`–`v3.13.23` require `--experimental-provider`).
- **PR-image build mode limitation:** Container-isolated CI providers (**GitLab CI**, Woodpecker CI, CircleCI, and Bitbucket Pipelines) cannot share host bind mounts and loopback access with the replayed container, so `keploy ci setup --product t1` refuses default PR-image build mode on those providers — use `--mode trigger` there, or run default PR-image build mode on GitHub Actions or Jenkins.
- **Plan requirement:** Traffic Replay CI credentials require a paid Keploy plan.

:::

## Prerequisites

1. **Connected cluster and recorded test sets:** Record at least one test set for your app on a Keploy Cloud or self-hosted Kubernetes cluster.
2. **Docker daemon on the runner (default build mode):** Default PR-image build replay builds `./Dockerfile` (set `KEPLOY_APP_IMAGE` to override the image tag) and runs `keploy cloud replay --image` locally on the runner, which requires a reachable Docker daemon (included on standard `ubuntu-latest` GitHub-hosted runners and Docker-enabled Jenkins agents).
3. **Self-hosted clusters:** Upgrade `k8s-proxy` to **`>= v3.11.12`** (required for OIDC Workload Identity; recommended for scoped API keys). Cluster URL and name are detected automatically from your registered cluster; if you pass `--k8s-proxy-url` or `--cluster`, they must match the cluster's server-registered values.
4. **Find your App ID:** Omit `--app` when running `keploy ci setup --product t1 --json` — the CLI points you to `keploy k8s status --json` to discover your cluster apps.

## Quick start (agent or terminal)

```bash
keploy ci setup --product t1 --app <your-app-id> --json
```

For post-deploy in-cluster verification on GitLab CI (or push-only main branch jobs on GitHub Actions and Jenkins):

```bash
keploy ci setup --product t1 --app <your-app-id> --provider gitlab_ci --mode trigger --json
```

If you prefer the Keploy Console, open **[app.keploy.io/ci-cd](https://app.keploy.io/ci-cd)**, expand **Manual setup**, select **Traffic Replay** and your CI provider, create a scoped credential (the key is revealed once — copy and store it as **`KEPLOY_API_KEY`** in your CI secret store), and commit the generated workflow file.

Follow the emitted `run` commands until `keploy ci doctor --json` passes.

## Modes and optional features

| Option                              | Flag                             | Permissions granted                                                                                                                            |
| ----------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **PR-image build replay** (default) | _(none)_                         | `app:view`, `testcase:read`, `mock:read`, `mapping:read`, `report:write`, `config:read`, `schema:read`                                         |
| **In-cluster post-deploy replay**   | `--mode trigger`                 | Adds `replay:start`, `replay:read` (push-only or protected environment; refuses `pr-and-push`)                                                 |
| **Auto-branching**                  | `--features branch_flow`         | Adds `branch:read`, `branch:write` and drops `--no-auto-branch` so `keploy cloud replay` finds or creates a per-PR Keploy branch automatically |
| **Debug bundle uploads**            | `--features upload_debug_bundle` | Adds `debugbundle:share` (default workflows pass `--disable-debug-bundle` without this feature)                                                |
| **Test normalization**              | `--features normalize`           | Adds `testcase:update`                                                                                                                         |
| **Auto-replay status**              | `--features autoreplay_status`   | Adds `autoreplay:read`                                                                                                                         |

Example with optional features:

```bash
keploy ci setup --product t1 --app <your-app-id> --mode trigger --features branch_flow,upload_debug_bundle --json
```

## Self-hosted Kubernetes clusters (`k8s-proxy`)

:::caution Minimum `k8s-proxy` version for OIDC
On self-hosted Traffic Replay clusters, **`k8s-proxy >= v3.11.12`** is required for OIDC Workload Identity and recommended for scoped API keys. Older `k8s-proxy` versions do not accept workload identity tokens: Keploy refuses `--auth oidc` for those clusters, and `keploy ci setup` uses a scoped API key when you omit `--auth`.
:::

For any Traffic Replay app with a cluster name (Keploy Cloud or self-hosted), `keploy ci setup` automatically includes `KEPLOY_CLUSTER` (`--cluster "$KEPLOY_CLUSTER"`) in the generated workflow. For self-hosted clusters, it also includes `KEPLOY_K8S_PROXY_URL` (never emitted on Keploy Cloud clusters). Both values are derived from the server's cluster record; if you pass `--k8s-proxy-url` or `--cluster` explicitly, they must match the registered values.

## OIDC Workload Identity (push-only or environment)

For push-only or protected-environment runs on GitHub Actions or GitLab CI with zero stored secrets:

```bash
keploy ci setup --product t1 --app <your-app-id> --provider github_actions --auth oidc --trigger push-only --json
```

On GitLab CI (post-deploy trigger mode with optional protected environment):

```bash
keploy ci setup --product t1 --app <your-app-id> --provider gitlab_ci --mode trigger --auth oidc --trigger push-only --json
```
