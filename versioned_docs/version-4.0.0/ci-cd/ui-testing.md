---
id: ui-testing
title: UI Testing in CI/CD
sidebar_label: UI Testing
pagination_label: UI Testing in CI/CD
description: Replay recorded Playwright UI journeys in GitHub Actions, GitLab CI, and Jenkins with Keploy UI Testing.
keywords:
  - keploy ui testing ci
  - keploy ui run ci
  - keploy ci setup ui
---

Replay your recorded Playwright browser journeys automatically on every pull request and push with `keploy ui run`.

:::note Supported CI providers and plan eligibility
**GitHub Actions**, **GitLab CI**, and **Jenkins** are supported out of the box on Enterprise CLI **`>= v3.13.24`** (`v3.13.22`–`v3.13.23` require `--experimental-provider` for GitLab CI and Jenkins). Other providers are available on request via `--experimental-provider`. UI Testing CI credentials are available on the **Free** plan (up to 1 live CI key per organization on Free; passwordless OIDC and `--auth local` have no key limit), and the generated workflow for local bundle replay (`--auth local --bundle-dir <dir>`) runs offline in CI without cloud credentials.
:::

## Prerequisites

1. **Start your web app in CI:** Pass `--start-cmd "<command>"` during setup (for example `--start-cmd "npm run start"`) or configure `APP_START_CMD` / `KEPLOY_UI_BASE_URL` in your CI variables so your app is reachable at `--base-url` before `keploy ui run` executes.
2. **Recorded UI journeys:**
   - **Cloud mode:** Ensure your app has recorded UI journeys in the Keploy Console.
   - **Local mode (`--auth local`):** Commit your recorded bundle directory (default `.keploy/ui-journeys`).
3. **Playwright dependencies:** The generated workflow installs Node dependencies (`npm ci` / `npm install`) and Playwright browsers (`npx playwright install --with-deps`) automatically.
4. **Find your App ID:** Omit `--app` when running `keploy ci setup --product ui --json` to follow the CLI's guided `keploy app create` flow.

## Quick start (agent or terminal)

```bash
keploy ci setup --product ui --app <your-app-id> --base-url http://localhost:3000 --start-cmd "npm run start" --json
```

If you prefer the Keploy Console, open **[app.keploy.io/ci-cd](https://app.keploy.io/ci-cd)**, expand **Manual setup**, select **UI Testing** and your CI provider, create a scoped credential (the key is revealed once — copy and store it as **`KEPLOY_API_KEY`** in your CI secret store), and commit the generated workflow file (for example `.github/workflows/keploy-ui.yml`).

## Choose an authentication mode

- **Scoped API key (default):** Grants `app:view`, `uipayload:read`, and `testgen:run` on the single app, stored as `KEPLOY_API_KEY`.
- **OIDC Workload Identity (`--auth oidc --trigger push-only`):** Supported on **GitHub Actions** and **GitLab CI**; exchanges a short-lived OIDC token with zero stored secrets.
- **Local bundle replay (`--auth local`):**
  ```bash
  keploy ci setup --product ui --app <your-app-id> --auth local --bundle-dir .keploy/ui-journeys --base-url http://localhost:3000 --start-cmd "npm run start" --write --json
  ```
  Running `keploy ci setup` still requires an interactive CLI session and `--app` (or `appId` in `keploy.yml`), while the generated CI workflow runs `KEPLOY_INVOKER=ci keploy ui run --bundle '.keploy/ui-journeys' --base-url 'http://localhost:3000'` without any Keploy API key or cloud auth in CI.

## Modes and optional features

| Mode / Feature       | CLI flag      | Permissions granted                         |
| -------------------- | ------------- | ------------------------------------------- |
| Default replay       | _(none)_      | `app:view`, `uipayload:read`, `testgen:run` |
| Read-only inspection | `--mode read` | `app:view`                                  |

## Generated workflow behavior

1. Installs the Enterprise CLI (self-hosted workflows enforce `>= v3.13.22`; use `>= v3.13.24` locally for out-of-the-box GitLab CI and Jenkins setup).
2. Installs Node dependencies and Playwright browsers (`npx playwright install --with-deps`), keeping Keploy credentials out of the install and app startup environment.
3. Starts your app using `--start-cmd` (or `APP_START_CMD`) and waits up to 120 seconds for `--base-url` (or `KEPLOY_UI_BASE_URL`) to respond before executing `keploy ui run`.
4. Uploads journey verdicts to Keploy Cloud in key or OIDC mode.
