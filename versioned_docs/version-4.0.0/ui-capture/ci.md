---
id: ci
title: "Run UI capture checks and journey replay in CI"
sidebar_label: Capture and replay in CI
description: Replay production-recorded UI journeys against preview, staging, or local builds with keploy ui run in CI, and verify that builds still record sessions and flows.
tags:
  - UI testing
  - UI capture
  - CI
keywords:
  - UI capture CI
  - keploy ui run
  - GitHub Actions
  - capture status
  - service account
  - UI_RUNNER
  - UI_READER
  - ingest key
  - origin-map
  - strict-origins
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

You can run two kinds of UI Testing checks in CI:

1. **Replay journeys as Playwright tests** (`keploy ui run`, in the `keploy` CLI `v3.9.24+`) against a local, preview, or staging build using production-recorded journeys or committed offline bundles, with no live backend required.
2. **Verify that a build still records sessions** by serving the build with a CI ingest key, driving scripted visits, ending each one immediately, and confirming that Keploy turns every visit into flows.

<AgentPrompt>

I want to replay my production app's recorded UI journeys as Playwright tests in GitHub Actions on every pull request, with no live backend. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: my CI (this page's workflows are for GitHub Actions), my frontend's build and start commands and the URL it serves on, my Node.js version (`keploy ui` needs 20.19 or later, or 22.12 or later), whether `@playwright/test` is in my repo, whether `gh` is installed and signed in, and whether the `keploy` CLI is `v3.9.24` or later (`keploy --version`; `keploy ui` runs on Linux and macOS only). Install or update the CLI yourself with the install script at `https://keploy.io/install.sh`, and tell me what you installed.
2. Ask me only what you can't find out yourself, and explain each choice in one line: the ID of the Keploy app that records my production traffic (PROD_APP_ID), and whether CI should replay against a local build, as this page's workflow does, or a preview or staging URL.
3. Create a scoped key, never a personal one: run `keploy service-account key create --app PROD_APP_ID --role UI_RUNNER --to-gh-secret KEPLOY_API_KEY`, and tell me an organization admin has to approve it once in the browser. Then ask me to add the repository variable `KEPLOY_PROD_APP_ID` with the app's ID.
4. Before CI, try it on my machine: sign in with `keploy login` (I approve it in the browser), build and start my app, and run `keploy ui run --app PROD_APP_ID --base-url APP_URL --app-wait 60s`. Show me the output.
5. Add `.github/workflows/ui-journey-replay.yml` as this page shows, with my own build and start commands and URL in place of `npm run build`, `npm run start` and `http://localhost:3000`.
6. For a preview or staging URL, rely on the automatic origin aliasing, and add `--origin-map LIVE_ORIGIN=RECORDED_ORIGIN` only when the same method and path were recorded on more than one origin. Add `--ignore-https-errors` for a self-signed certificate, and `--storage-state ./storage-state.json` if the app expects pre-seeded cookies or `localStorage`.
7. For pull requests that get no `KEPLOY_API_KEY`, offer to commit bundles recorded with `keploy ui explore` or `keploy ui record`, and replay them with `keploy ui run --bundle .keploy/ui-journeys --base-url http://localhost:3000`.
8. Check it worked: the replay step exits `0` when every replayed journey passes. `1` means findings: run `keploy ui explain --app PROD_APP_ID` and tell me each failing journey's cause. `5` and `10` to `15` are sign-in, environment, nondeterminism or usage failures: tell me which, from the CLI page's exit codes.
9. Tell me what you did and what changed, then offer the next step: the capture check on this page, which proves each build still records visits (it needs a CI app, its ingest key and a `UI_READER` key).

Stop and ask me before you create a key, add a repository secret or variable, commit, push or open a pull request. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code, and never put an API key or a CI key into a file that git tracks.

</AgentPrompt>

## What CI can do today {#what-ci-can-do-today}

- **Replay journeys as Playwright tests.** The `keploy` CLI (`v3.9.24+`) runs `keploy ui run` against a local build or a preview/staging URL, mocking every recorded network call from your production recordings (or from offline local `--bundle` files). Cloud runs authenticate with a scoped `UI_RUNNER` service-account key in `KEPLOY_API_KEY`.
- **Record visits to a build.** The build carries an ingest key, a scripted browser visits it, and each visit is ended at once with `POST /ui/v1/sessions/<session id>/complete`, so its flows follow within a minute or two instead of after 30 idle minutes.
- **Read what was recorded.** Capture status, flows, the flow graph and the journey plan are read with an API key: a service-account key bound to the `UI_READER` role on the app, or a personal access token with the `read` scope.

## Replay journeys in CI {#replay-journeys-in-ci}

Use `keploy ui run` in pull request checks to replay your production app's top user journeys against a local, preview, or staging build without standing up a backend or database. (`keploy ui` runs on Linux and macOS.)

### Create a `UI_RUNNER` service-account key {#create-ui-runner-key}

Do not put a personal API key in CI. Create a scoped service-account key bound to the `UI_RUNNER` role on the app you want to replay (available on Free and paid plans) and store it directly in GitHub Actions secrets as `KEPLOY_API_KEY`:

```bash
keploy service-account key create \
  --app PROD_APP_ID \
  --role UI_RUNNER \
  --to-gh-secret KEPLOY_API_KEY
```

Replace `PROD_APP_ID` with the ID of the Keploy app that records your production traffic.

An organization admin approves the request once in the browser. See [`keploy service-account key create`](../running-keploy/cli-commands.md#service-account) for `--to-file`, `--ttl-days`, and `--rotate` options.

### Replay against a local build in GitHub Actions {#replay-local-build-ci}

This workflow builds your frontend, starts it locally, and replays your production app's journey plan against `http://localhost:3000`. It needs:

- the variable `KEPLOY_PROD_APP_ID`: the Keploy app ID whose production journeys you want to replay;
- the secret `KEPLOY_API_KEY`: the `UI_RUNNER` service-account key created above.

```yaml title=".github/workflows/ui-journey-replay.yml"
name: UI journey replay

on:
  pull_request:

jobs:
  replay:
    if: github.event.pull_request.head.repo.full_name == github.repository && github.actor != 'dependabot[bot]'
    runs-on: ubuntu-latest
    timeout-minutes: 20
    env:
      KEPLOY_API_KEY: ${{ secrets.KEPLOY_API_KEY }}
      KEPLOY_APP_ID: ${{ vars.KEPLOY_PROD_APP_ID }}
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Install dependencies and Chromium
        run: |
          npm ci
          npx playwright install --with-deps chromium

      - name: Install Keploy CLI
        run: |
          source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"

      - name: Build and replay production journeys against localhost
        run: |
          npm run build
          npm run start &
          APP_PID=$!
          trap 'kill "$APP_PID" 2>/dev/null || true' EXIT
          keploy ui run \
            --app "$KEPLOY_APP_ID" \
            --base-url http://localhost:3000 \
            --app-wait 60s
```

`keploy ui run` waits up to `--app-wait` (default `30s`) for `--base-url` to respond, replays the journey plan's selected (and pinned) runnable journeys with recorded network responses mocked, and uploads the verdict to Keploy. It exits `0` when all replayed journeys pass, `1` when findings occur, or a non-zero error code (`5`, `10`–`15`) on sign-in, environment, nondeterminism, or usage failures; any non-zero code fails the CI step.

### Replay against a staging or preview URL with cross-origin APIs {#replay-staging-preview-ci}

When your CI job points `--base-url` at a preview deploy or staging build whose frontend calls a different API host than production (for example `https://api.staging.example.com` instead of recorded `https://api.example.com`):

- **Automatic aliasing by default:** Keploy binds each live API origin independently and one-to-one to its matching recorded API origin, synthesizes CORS `OPTIONS` preflight responses, and keeps third-party analytics and widget calls out of origin matching. Even apps talking to multiple backend hosts work automatically when each method and path matches a single recorded origin.
- **Explicit mapping or strict origin matching:** Pass repeatable `--origin-map <live-origin>=<recorded-origin>` flags (live origin on the left, recorded origin on the right) when the same method and path were recorded on more than one origin, when an automatic binding conflicts with an already-bound origin, or when you want to map origins explicitly. Add `--strict-origins` to disable automatic aliasing and require exact or explicitly mapped origins only:

```bash
keploy ui run \
  --app "$KEPLOY_APP_ID" \
  --base-url "$PREVIEW_URL" \
  --origin-map https://api.staging.example.com=https://api.example.com \
  --origin-map https://auth.staging.example.com=https://auth.example.com \
  --strict-origins
```

Add `--ignore-https-errors` if your staging or preview environment uses a self-signed TLS certificate, or `--storage-state ./storage-state.json` if the app expects pre-seeded cookies or `localStorage`.

For pull requests that do not have `KEPLOY_API_KEY` available (or for zero-SDK local journeys), commit local bundles recorded with [`keploy ui explore`](./cli.md#keploy-ui-explore) or [`keploy ui record`](./cli.md#keploy-ui-record) and replay them offline:

```bash
keploy ui run --bundle .keploy/ui-journeys --base-url http://localhost:3000
```

See [UI Testing CLI reference](./cli.md#keploy-ui-run) for all flags, visual diffing options, and exit codes.

## Verify that a build still records {#verify-build-records}

The rest of this page sets up a capture-health check for GitHub Actions with the [React sample shop](https://github.com/keploy/samples-typescript/tree/main/ui-capture-react-shop): it serves the build with a dedicated CI ingest key, drives a few visits in a headless browser, ends each one immediately, and waits until Keploy has turned every visit into flows.

## Keys at build time {#keys-at-build-time}

The check uses two keys, and they go to different places:

- **The ingest key goes into the build.** The SDK reads it in the browser, so it is built into the page: as `VITE_KEPLOY_INGEST_KEY` in the React shop, `NEXT_PUBLIC_KEPLOY_INGEST_KEY` in the Next.js shop. An ingest key can only post recordings into its app, so it is safe in a page, but whatever page sends it records into that app. Build what CI visits with the key of the app you keep for CI, never with production's.
- **The read key stays in the CI job.** It reads the app's capture status and flows, so keep it in your CI's secrets and never put it in a build.

## Keep CI visits out of production journeys {#keep-ci-visits-out-of-production-journeys}

Give CI an app of its own, such as `storefront-web-ci`. An app's journeys are built from every session it receives in the last 30 days, so scripted visits that record into your production app weigh on its journeys' shares as much as real visitors do. [One app per environment](./ingest-keys.md#one-app-per-environment) explains why.

Create the app with `POST /client/v1/apps` (see [Create an app](./rest-api.md#create-an-app)), then its ingest key, in the Keploy Console or with the API: see [Create one](./ingest-keys.md#create-one). A key created in the Console does not expire; one created with the API can (`ttlDays`).

## Create the service account {#create-the-service-account}

A service account is an identity for a pipeline: it belongs to the organization, not a person, starts with no access, and signs in only with its own keys. Bound to the `UI_READER` role on one app, its key reads that app's capture status, flows, flow graph, journeys, impact and test runs. It cannot create or delete apps, list, mint or revoke ingest keys, or recompute the journey plan.

You need to be an organization admin. `UI_READER` and `UI_RUNNER` are available on Free and paid plans (on the Free plan, an organization can keep one live service-account key across `MOCK_READER`, `UI_READER`, and `UI_RUNNER`). You can also create a `UI_READER` key directly from the CLI with [`keploy service-account key create`](../running-keploy/cli-commands.md#service-account) (`--role UI_READER`). In the Keploy Console, Keploy asks you to sign in again first when your sign-in is not recent (**Confirm it's you**).

1. Click your avatar at the bottom of the sidebar, then **Account Settings**. Under **Account**, click **Service Accounts**.
2. Click **New service account**, give it a **Name**, such as `ui-capture-ci`, and click **Create service account**. Its access opens next.
3. Click **Grant access**, or the **Grant permissions** tab. Under **Where does it apply**, keep **App**, and under **Apps** pick the app you keep for CI. Under **What they can do**, tick **UI_READER**. Under **For how long**, the grant lasts 90 days unless you pick another length or **No expiry**. Click **Grant access**.
4. Back on the **Service Accounts** list, click **Keys** on the account's row, then **New key**. Give it a **Key name**, such as `GitHub Actions`, pick its **Expiration**, from 30 to 365 days (90 by default; a service-account key always expires), and click **Create key**.
5. Copy the key: it is shown only once. Click **I've copied my token**.

Add the key to your repository as a secret, `KEPLOY_UI_READER_KEY` below. When the grant or the key expires, the key no longer reads the app: create a new key, or grant the role again, before then.

A personal access token with the `read` scope reads the same data, with its owner's access to the app.

## A capture check for each pull request {#a-capture-check-for-each-pull-request}

This workflow builds the React sample shop with the CI app's ingest key, serves the build, runs the shop's five scripted visits, and waits until every visit has become flows. It is written for a copy of the [samples repository](https://github.com/keploy/samples-typescript), where the shop is the folder `ui-capture-react-shop`; in your own repository, set `working-directory` and `cache-dependency-path` to your app's folder. It needs, in the repository's settings:

- the variable `KEPLOY_CI_APP_ID`: the CI app's ID;
- the secret `KEPLOY_CI_INGEST_KEY`: the CI app's ingest key;
- the secret `KEPLOY_UI_READER_KEY`: the service-account key from above.

```yaml title=".github/workflows/ui-capture-check.yml"
name: UI capture check

on:
  pull_request:

# recentSessions lists an app's ten newest sessions: one check at a time.
concurrency:
  group: ui-capture-check
  cancel-in-progress: false

jobs:
  capture-check:
    # Fork and Dependabot pull requests get no Actions secrets: skip them.
    if: github.event.pull_request.head.repo.full_name == github.repository && github.actor != 'dependabot[bot]'
    runs-on: ubuntu-latest
    timeout-minutes: 30
    defaults:
      run:
        shell: bash
        working-directory: ui-capture-react-shop
    env:
      KEPLOY_API: https://api.keploy.io
      KEPLOY_APP_ID: ${{ vars.KEPLOY_CI_APP_ID }}
      KEPLOY_API_KEY: ${{ secrets.KEPLOY_UI_READER_KEY }}
      VITE_KEPLOY_INGEST_ENDPOINT: https://api.keploy.io/ui/v1/ingest
      VITE_KEPLOY_INGEST_KEY: ${{ secrets.KEPLOY_CI_INGEST_KEY }}
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: ui-capture-react-shop/package-lock.json

      - name: Install
        run: npm ci

      - name: Install Chromium for Playwright
        run: npx playwright install --with-deps chromium

      - name: Build with the CI app's ingest key
        run: npm run build

      - name: Record five visits, each completed at once
        run: |
          npm run preview &
          timeout 60 bash -c 'until curl -fs http://localhost:4173 >/dev/null; do sleep 1; done'
          npm run -s demo:visits | tee visits.log

      - name: Check that every visit became flows
        run: |
          ui="$KEPLOY_API/client/v1/apps/$KEPLOY_APP_ID/ui"
          auth="Authorization: Bearer $KEPLOY_API_KEY"
          ids=$(sed -n 's/^visit .* -- session \(.*\) completed$/\1/p' visits.log)
          [ -n "$ids" ] || { echo "::error::no visit was recorded"; exit 1; }
          for attempt in $(seq 15); do
            status=$(curl -fsS "$ui/capture-status" -H "$auth")
            waiting=0
            for id in $ids; do
              state=$(jq -r --arg id "$id" '.data.recentSessions[] | select(.sdkSessionId == $id) | .status' <<<"$status")
              echo "session $id: ${state:-not listed yet}"
              case "$state" in
                PROCESSED) ;;
                FAILED) echo "::error::session $id could not be turned into flows"; exit 1 ;;
                *) waiting=1 ;;
              esac
            done
            [ "$waiting" = 0 ] && break
            [ "$attempt" = 15 ] && { echo "::error::the visits had no flows after 15 minutes"; exit 1; }
            sleep 60
          done
          flows=$(curl -fsS "$ui/flows?limit=200" -H "$auth")
          for id in $ids; do
            sid=$(jq -r --arg id "$id" '.data.recentSessions[] | select(.sdkSessionId == $id) | .id' <<<"$status")
            count=$(jq --arg sid "$sid" '[.data[] | select(.sessionId == $sid)] | length' <<<"$flows")
            echo "session $id: $count flows"
            [ "$count" -gt 0 ] || { echo "::error::session $id made no flow"; exit 1; }
          done
```

What each part does:

- **`npm run build`** builds the shop with the two `VITE_KEPLOY_` variables from the job's environment, so the page records into the CI app.
- **`npm run -s demo:visits`** drives five visits through the served build in a headless Chromium. Each visit waits until the capture is recording, ends it with `KeployCapture.stop()`, and completes its session with the ingest key, then prints its session id: `visit 1/5: / > /products > /cart > /checkout -- session <id> completed`. A visit that cannot be completed, such as one whose key was revoked, fails the step.
- **The check** reads [capture status](./rest-api.md#capture-status) once a minute, as often as Keploy extracts flows, until each of this run's sessions, found by its `sdkSessionId` in `recentSessions`, is `PROCESSED`. A `FAILED` session fails the check at once. Then it [lists the flows](./rest-api.md#list-flows), newest first, and checks that each session made at least one: a flow's `sessionId` is the session's `id`.

The check waits on the run's own sessions, not on the app's `state`. `state` is `FLOWS_READY` as soon as the app has any flow, so on an app that earlier runs recorded into, it says nothing about this run.

### For your own app {#for-your-own-app}

Replace the build, serve and visit steps with your own. Your scripted visit has to end its capture and complete its session, and print the session id the check reads. The sample shop shows how: a Playwright init script sets `window.keployScriptedVisit` before the page loads ([`scripts/visits.mjs`](https://github.com/keploy/samples-typescript/blob/main/ui-capture-react-shop/scripts/visits.mjs)), and the shop's own [`src/scripted-visits.ts`](https://github.com/keploy/samples-typescript/blob/main/ui-capture-react-shop/src/scripted-visits.ts) then lets the script call `KeployCapture.stop()` and read `KeployCapture.getSessionId()`. The script completes the session with `POST /ui/v1/sessions/<session id>/complete` and the ingest key in `X-API-Key`. Ordinary visitors' pages never set that flag, so the hook does nothing for them.

To visit a preview deploy instead of a build the job serves, point the visits at it: the shop's script takes the address in `SHOP_URL`. That deploy has to be built with the CI app's ingest key too.

## What the capture check proves {#what-the-check-proves}

A green capture check means the build starts the capture SDK, its ingest key and endpoint are right, and its visits reach Keploy and become flows. It does not test your app's UI behaviour or catch regressions: use [`keploy ui run`](#replay-journeys-in-ci) for that. If either workflow fails, [Troubleshooting](./troubleshooting.md) lists the usual causes.

## Related

- [UI Testing CLI reference](./cli.md)
- [Ingest keys and environments](./ingest-keys.md)
- [REST API](./rest-api.md)
- [Sessions and sampling](./sessions-and-sampling.md#end-a-visit-at-once)
- [Operate UI capture from an AI agent](./agents.md)
- [Troubleshooting](./troubleshooting.md)
