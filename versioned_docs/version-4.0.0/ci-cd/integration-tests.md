---
id: integration-tests
title: Integration Tests (Cloud Replay) in CI/CD
sidebar_label: Integration Tests
description: Run Keploy Integration Tests (Cloud Replay) in GitHub Actions, Jenkins, or GitLab CI (--mode trigger) for both SaaS and self-hosted clusters.
---

# Integration Tests (Cloud Replay) in CI/CD

Replay recorded integration test sets against your service on every pull request and push using `keploy cloud replay`.

> **Supported CI providers:** **GitHub Actions** and **Jenkins** support default PR-image Integration Tests out of the box. **GitLab CI** is supported out of the box with `--mode trigger` (post-deploy push-only verification). GitLab CI, Woodpecker CI, CircleCI, and Bitbucket Pipelines refuse default PR-image mode because container-isolated Docker daemons cannot reach the replayed app on `localhost` or bind-mount test sets -- use `github_actions`, `jenkins`, or `--mode trigger`. Other providers remain **available on request** via `--experimental-provider`.
>
> **Plan requirement:** Scoped Integration Tests CI credentials minted via `keploy ci` require a paid Keploy plan (see [Traffic Replay Plans](/docs/traffic-replay/plans/) for Playground cluster allowances); self-hosted clusters require an **Enterprise** plan.

## Before Your First Run

1. **Connected cluster & recorded test sets:** Record at least one test set for your app on a SaaS or self-hosted Kubernetes cluster.
2. **Docker daemon on the runner:** Local runner replay (`keploy cloud replay`) needs a reachable Docker daemon (included on standard `ubuntu-latest` GitHub-hosted runners).
3. **Self-hosted clusters (Enterprise plan):** Upgrade `k8s-proxy` to **`>= v3.11.12`** and pass `--k8s-proxy-url` and `--cluster` if you want to override the cluster heartbeat URL.
4. **Finding your App ID:** If you do not have `<your-app-id>` handy, omit `--app` when running `keploy ci setup --product t1 --json` - the CLI will point you to `keploy k8s status` to discover your cluster apps.

## Quick Start (Agent or Terminal)

```bash
keploy ci setup --product t1 --app <your-app-id> --json
```

If you prefer the Keploy Console, open **[app.keploy.io/ci-cd](https://app.keploy.io/ci-cd)**, select **Integration Tests**, mint a scoped credential, save the revealed key as **`KEPLOY_API_KEY`** in GitHub Settings -> Secrets and variables -> Actions, and commit `.github/workflows/keploy-t1.yml`.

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

> **Important:** Self-hosted Integration Tests clusters require an **Enterprise** plan and **`k8s-proxy >= v3.11.12`** for scoped API keys and OIDC workload identity tokens.

When your app belongs to a self-hosted cluster, `keploy ci setup` automatically includes `KEPLOY_K8S_PROXY_URL` and `--cluster <name>` in the generated workflow (never on SaaS clusters). You can also pass `--k8s-proxy-url https://k8s-proxy.your-company.internal --cluster <cluster-name>` explicitly.

## OIDC Workload Identity (Push-Only)

For push-only runs on your default branch with zero stored secrets:

```bash
keploy ci setup --product t1 --app <your-app-id> --auth oidc --trigger push-only --json
```
