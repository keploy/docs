---
id: index
title: Set up CI/CD with Keploy
sidebar_label: Unified CI/CD setup
pagination_label: Set up CI/CD with Keploy
description: Set up least-privilege CI/CD for Traffic Replay, Universal Mocker, and UI Testing in GitHub Actions, GitLab CI, and Jenkins with scoped keys or OIDC workload identity.
keywords:
  - keploy ci cd
  - github actions
  - gitlab ci
  - jenkins
  - ci setup
  - oidc workload identity
  - service account api keys
---

Keploy provides a single, unified CI/CD setup flow across three Keploy testing products:

- **[Traffic Replay (`t1`)](/docs/ci-cd/integration-tests/)** — replay recorded traffic against your service in CI (Keploy Cloud or self-hosted Kubernetes cluster).
- **[Universal Mocker (`t2`)](/docs/ci-cd/universal-mocker/)** — replay recorded dependency mocks offline during your existing test suite.
- **[UI Testing (`ui`)](/docs/ci-cd/ui-testing/)** — run recorded Playwright browser journeys in CI.

:::note Supported CI providers and minimum versions

- **Supported out of the box:** **GitHub Actions** (`github_actions`), **GitLab CI** (`gitlab_ci`), and **Jenkins** (`jenkins`).
- **Other providers (CLI):** Woodpecker CI (`woodpecker_ci`), CircleCI (`circleci`), Azure Pipelines (`azure_pipelines`), Bitbucket Pipelines (`bitbucket_pipelines`), AWS CodeBuild (`aws_codebuild`), and manual shell (`manual`) are available on request; pass `--experimental-provider` in the CLI to view and generate templates.
- **Minimum versions:** Unified CI/CD setup requires Keploy Enterprise CLI **`>= v3.13.22`** (**`>= v3.13.24`** for out-of-the-box GitLab CI and Jenkins; `v3.13.22`–`v3.13.23` require `--experimental-provider` for GitLab CI and Jenkins). For self-hosted Traffic Replay clusters, **`k8s-proxy >= v3.11.12`** is required for OIDC Workload Identity and recommended for scoped API keys.

:::

## Choose a setup path

1. **With your AI coding agent (recommended):** Install the Enterprise CLI (**`>= v3.13.24`** for out-of-the-box GitHub Actions, GitLab CI, and Jenkins; minimum `v3.13.22`), then ask your agent to run `keploy ci setup --json`. See **[AI agent CI/CD setup](/docs/ci-cd/agent-setup/)**.
2. **In the Keploy Console:** Open **[app.keploy.io/ci-cd](https://app.keploy.io/ci-cd)** (or `/ci-cd` on a self-hosted Console). The top **Set up with your agent** card builds a ready-to-paste prompt for your app, product, and CI provider and includes one-click links for Cursor, VS Code, and Claude Code. Below it, expand **Manual setup** to select your product and CI provider, create a scoped credential — the raw key is revealed **once** in a one-time banner (copy and store it as `KEPLOY_API_KEY` in your CI secret store; it cannot be viewed again) — and commit the generated workflow file.

For local `keploy record` / `keploy test` pipelines and full provider YAML examples, see [Run Keploy in CI](/docs/ci-cd/overview/).

## Security model and least-privilege credentials

Every credential created by `keploy ci` or `/ci-cd` is bound to a dedicated, app-scoped service account:

- **One credential per app and product** — never an org-wide Personal Access Token or admin key.
- **Interactive sign-in and browser approval** — CI credentials cannot be minted with an existing API key. CLI mints use a bound device-authorization flow requiring a human to review and approve the exact app, permissions, and destination in the browser; Console mints on `/ci-cd` are created directly from your signed-in browser session.
- **Owner-bounded permissions** — the granted permissions are always bounded by the approving user's live permissions on the target app.
- **Server-verified audit trail** — creation, first use, OIDC token exchange, trust-policy pinning and deletion, adoption, status changes, and revocation are recorded server-side and visible to organization admins under **Settings → Account → CI/CD Audit** (`/settings/ci-audit`, linked as **CI Audit Log** from `/ci-cd`) and via `keploy ci audit`.
- **Owner-bound enforcement** — if the user who created a CI credential leaves the organization or is deactivated, CI runs fail closed until an organization admin explicitly adopts ownership (which revokes the prior owner's live keys so the new owner mints fresh ones).
- **Plan eligibility:** **Universal Mocker (`t2`)** (cloud or `--auth local` credential-free mode) and **UI Testing (`ui`)** (cloud or `--auth local`) are available on the **Free** plan, with a limit of **1 live CI key per organization** on the Free plan (you can also use passwordless OIDC on GitHub Actions or GitLab CI on protected branches, or `--auth local` credential-free mode). **Traffic Replay (`t1`)** CI credentials require a paid plan.

## Authentication modes

| Mode                                  | Best for                                           | How it works                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Scoped expiring API key** (default) | Pull requests, merge requests, and pushes          | Mints a 90-day default (`--ttl-days` 1–365) app-scoped key and stores it directly in your CI secret store (`--to-gh-secret KEPLOY_API_KEY`, `--to-glab-var KEPLOY_API_KEY`, or `--to-file <path>` outside the repo with mode `0600`). Supports owner-only rotation (`--rotate --grace-hours` 0–24).                                                                        |
| **OIDC Workload Identity**            | Push-only and protected-branch jobs (zero secrets) | Supported on **GitHub Actions** and **GitLab CI** (`--auth oidc --trigger push-only`, or `--trigger environment --env <name>`). Exchanges a short-lived signed OIDC token for an app-scoped Keploy access token (policy TTL 1–365 days; defaults to 90 days in the CLI via `--ttl-days` and 365 days in the Console). Pull-request and merge-request jobs use scoped keys. |
| **Local (credential-free)**           | Offline Universal Mocker or local UI Testing       | Running `keploy ci setup --auth local` still uses your signed-in CLI session and app ID to generate the workflow, while the **generated CI workflow** replays committed local mocks (`keploy mock replay --local`) or a committed UI journey bundle (`keploy ui run --bundle`, configured with `--bundle-dir`) with no Keploy API key or cloud auth required in CI.        |

## Configure self-hosted Keploy

Pass `--api-server-url https://api.your-company.internal` to `keploy ci setup`, `keploy ci credential create`, `keploy ci doctor`, and `keploy ci audit` (or export `KEPLOY_API_SERVER_URL`). Generated workflows pin `KEPLOY_API_SERVER_URL`, guard that the runner installs Enterprise CLI `>= v3.13.22`, and include `KEPLOY_K8S_PROXY_URL` for self-hosted Traffic Replay clusters (`KEPLOY_CLUSTER` is included for any Traffic Replay app that has a cluster name, whether Keploy Cloud or self-hosted).

For self-hosted OIDC issuers — such as GitHub Enterprise Server (`https://HOST/_services/token`) or self-managed GitLab — configure `KEPLOY_OIDC_CUSTOM_ISSUERS` on `api-server` with comma-separated `<platform>=<issuer_url>` entries using `github=` or `gitlab=` over HTTPS on port `443`.

## Provider notes

- **GitHub Actions (`github_actions`):** Supported out of the box with automatic secret storage (`gh secret set`), push-only and environment-gated OIDC workload identity (always pinned to a branch or tag `ref`), and full workflow checks in `keploy ci doctor`.
- **GitLab CI (`gitlab_ci`):** Supported out of the box with masked CI/CD variable storage (`glab`), push-only and protected-environment OIDC workload identity, and `.gitlab/keploy-*.yml` include checks in `keploy ci doctor`. Leave **Protect variable** off for merge-request pipelines on unprotected branches (`--protected` is only for push-only pipelines). For Traffic Replay (`t1`), GitLab CI uses post-deploy `--mode trigger`.
- **Jenkins (`jenkins`):** Supported out of the box using scoped expiring API keys stored as a `KEPLOY_API_KEY` secret text credential in **Manage Jenkins → Credentials** (Jenkins does not use OIDC). Supports both Traffic Replay PR-image build mode and `--mode trigger`.
- **Other providers (`--experimental-provider`):** Woodpecker CI, CircleCI, Azure Pipelines, Bitbucket Pipelines, AWS CodeBuild, and manual shell are available on request. For Woodpecker CI, pass `--woodpecker-path <path>` to `keploy ci doctor` if your project uses a custom pipeline path.
