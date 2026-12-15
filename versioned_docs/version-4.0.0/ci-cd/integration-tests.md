---
id: integration-tests
title: Traffic Replay (Cloud Replay) in CI/CD
sidebar_label: Traffic Replay
description: Run Keploy Traffic Replay (Cloud Replay) in GitHub Actions for both SaaS and self-hosted clusters (other providers available on request).
---

# Traffic Replay (Cloud Replay) in CI/CD

Replay recorded production traffic test sets against your PR's built application image on every pull request and push using `keploy cloud replay`.

> **Supported CI provider:** **GitHub Actions** is supported out of the box (requires a runner with Docker daemon access for building and replaying the application image). Other VM-based providers (Jenkins, Azure Pipelines, AWS CodeBuild) are **available on request** (pass `--experimental-provider` to preview templates).
>
> **Plan requirement:** Traffic Replay CI credentials require a paid Keploy plan.

## Before Your First Run

1. **Connected cluster & recorded test sets:** Record at least one test set for your app on a SaaS or self-hosted Kubernetes cluster.
2. **Docker daemon on the runner:** Local runner replay (`keploy cloud replay`) needs a reachable Docker daemon (included on standard `ubuntu-latest` GitHub-hosted runners).
3. **Self-hosted clusters:** Upgrade `k8s-proxy` to **`>= v3.11.2`** and pass `--k8s-proxy-url` and `--cluster` if you want to override the cluster heartbeat URL.
4. **Finding your App ID:** If you do not have `<your-app-id>` handy, omit `--app` when running `keploy ci setup --product t1 --json` — the CLI will point you to `keploy k8s status` to discover your cluster apps.

## Quick Start (Agent or Terminal)

```bash
keploy ci setup --product t1 --app <your-app-id> --json
```

If you prefer the Keploy Console, open **[app.keploy.io/ci-cd](https://app.keploy.io/ci-cd)**, select **Traffic Replay**, mint a scoped credential, save the revealed key as **`KEPLOY_API_KEY`** in GitHub Settings → Secrets and variables → Actions, and commit `.github/workflows/keploy-t1.yml`.

Follow the emitted `run` commands until `keploy ci doctor --json` passes.

## Modes & Optional Features

| Option                            | Flag                             | Extra permissions granted                                                                              |
| --------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Local runner replay** (default) | _(none)_                         | `app:view`, `testcase:read`, `mock:read`, `mapping:read`, `report:write`, `config:read`, `schema:read` |
| **In-cluster replay**             | `--mode trigger`                 | Adds `replay:start`, `replay:read`                                                                     |
| **Auto-branching & PR comments**  | `--features branch_flow`         | Adds `branch:read`, `branch:write`                                                                     |
| **Debug bundle uploads**          | `--features upload_debug_bundle` | Adds `debugbundle:share`                                                                               |
| **Test normalization**            | `--features normalize`           | Adds `testcase:update`                                                                                 |
| **Auto-replay status**            | `--features autoreplay_status`   | Adds `autoreplay:read`                                                                                 |

Example with optional features:

```bash
keploy ci setup --product t1 --app <your-app-id> --mode trigger --features branch_flow,upload_debug_bundle --json
```

## Self-Hosted Kubernetes Clusters (`k8s-proxy`)

> **Important:** Self-hosted Traffic Replay credentials (both scoped API keys and OIDC workload identities) require **`k8s-proxy >= v3.11.2`**.

When your app belongs to a self-hosted cluster, `keploy ci setup` automatically includes `KEPLOY_K8S_PROXY_URL` and `--cluster <name>` in the generated workflow (never on SaaS clusters). You can also pass `--k8s-proxy-url https://k8s-proxy.your-company.internal --cluster <cluster-name>` explicitly.

## OIDC Workload Identity (Push-Only)

For push-only runs on your default branch with zero stored secrets:

```bash
keploy ci setup --product t1 --app <your-app-id> --auth oidc --trigger push-only --json
```
