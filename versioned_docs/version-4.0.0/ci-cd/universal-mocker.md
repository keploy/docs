---
id: universal-mocker
title: Universal Mocker in CI/CD
sidebar_label: Universal Mocker
pagination_label: Universal Mocker in CI/CD
description: Replay recorded dependency mocks offline in GitHub Actions, GitLab CI, and Jenkins with Keploy Universal Mocker.
keywords:
  - keploy universal mocker ci
  - keploy mock replay ci
  - keploy ci setup t2
---

Run your existing unit and integration test suite in CI with recorded external dependencies replayed deterministically by Keploy Universal Mocker.

:::note Supported CI providers and plan eligibility
**GitHub Actions**, **GitLab CI**, and **Jenkins** are supported out of the box on Enterprise CLI **`>= v3.13.24`** (`v3.13.22`–`v3.13.23` require `--experimental-provider` for GitLab CI and Jenkins). Other providers are available on request via `--experimental-provider`. Universal Mocker CI credentials (both cloud and `--auth local`) are available on the **Free** plan (up to 1 live CI key per organization on Free; passwordless OIDC and `--auth local` have no key limit).
:::

## Prerequisites

Make sure these prerequisites are committed to your repository before opening your CI pull request:

1. **A `keploy.yml` with `mock.command`** — your repository's test command (for example `go test ./...`, `pytest`, or `npm test`) configured under `mock.command`.
2. **Recorded mocks:**
   - **Cloud mode (scoped key or OIDC):** Run `keploy mock record` and `keploy mock publish` locally and commit the generated **`keploy.lock`** file to your repository.
   - **Local mode (`--auth local`):** Commit the local `keploy/` mock recordings directory alongside `keploy.yml`.
3. **Privileged Linux runner:** Universal Mocker attaches an eBPF proxy during replay. Standard `ubuntu-latest` GitHub-hosted runners work out of the box; container-based CI jobs (such as GitLab CI or Docker-based runners) must run privileged and include your project's toolchain.
4. **Find your App ID:** Omit `--app` when running `keploy ci setup --product t2 --json` — the CLI reads `appId` from `keploy.yml` or guides you to create an app with `keploy app create`.

## Quick start (agent or terminal)

```bash
keploy ci setup --product t2 --app <your-app-id> --json
```

If you prefer the Keploy Console, open **[app.keploy.io/ci-cd](https://app.keploy.io/ci-cd)**, expand **Manual setup**, select **Universal Mocker** and your CI provider, create a scoped credential (the key is revealed once — copy and store it as **`KEPLOY_API_KEY`** in your CI secret store), and commit the generated workflow file (for example `.github/workflows/keploy-t2.yml`).

Follow the emitted `run` commands through browser consent and `keploy ci doctor --json`.

## Choose an authentication mode

1. **Scoped expiring API key (default, recommended for PRs and MRs):**
   Works on pull requests, merge requests, and pushes across GitHub Actions, GitLab CI, and Jenkins. Mints an app-scoped key (`app:view`, `mock:read`, `report:write`, plus optional `mock:listmain` and `branch:read` when held by the approving user) and stores it as `KEPLOY_API_KEY`.
2. **OIDC Workload Identity (push-only or protected environment, zero stored secrets):**
   Supported on **GitHub Actions** and **GitLab CI**:
   ```bash
   keploy ci setup --product t2 --app <your-app-id> --auth oidc --trigger push-only --json
   ```
   Pins your repository and branch ref (`refs/heads/<default-branch>`) so no long-lived API key is stored in CI.
3. **Local mode (`--auth local`, credential-free in CI, Free-plan friendly):**
   ```bash
   keploy ci setup --product t2 --app <your-app-id> --auth local --write --json
   ```
   Running `keploy ci setup` still requires an interactive CLI session and `--app` (or `appId` in `keploy.yml`), while the generated CI workflow replays committed local mocks with `KEPLOY_INVOKER=ci keploy mock replay --local --on-miss fail` — zero Keploy API key or cloud auth required in CI.

## Modes and optional features

| Mode / Feature         | CLI flag                       | Permissions granted                                                                          |
| ---------------------- | ------------------------------ | -------------------------------------------------------------------------------------------- |
| Default replay (cloud) | _(none)_                       | `app:view`, `mock:read`, `report:write` (optional when held: `mock:listmain`, `branch:read`) |
| Record mode            | `--mode record`                | Adds `mock:write`                                                                            |
| Branch flow            | `--features branch_flow`       | Adds `branch:read`, `branch:write` (available with `--mode record`)                          |
| Lock branches          | `--features lock_has_branches` | Adds `branch:read`                                                                           |

## Generated workflow behavior

- Sets `KEPLOY_INVOKER=ci` (per-test checks and exact matching are on by default; any unrecorded outbound call fails the replay even when the test itself passed).
- Cloud auth modes run `keploy mock replay --lock keploy.lock --on-miss fail` so any unrecorded outbound dependency call fails the build deterministically.
- Local mode runs `keploy mock replay --local --on-miss fail` using `mock.command` from `keploy.yml`.
- Fails fast before running tests if `KEPLOY_API_KEY` is missing in key mode.

## Self-hosted Keploy

Add `--api-server-url https://api.your-company.internal` to `keploy ci setup`, `keploy ci credential create`, and `keploy ci doctor`.
