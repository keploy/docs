---
id: ui-capture
title: Capture real user flows from your web app
sidebar_label: Overview
description: Keploy UI Testing records real user sessions in your web app, turns each visit into UI flows and journeys, and replays the most common journeys as Playwright tests. Read them in the Keploy Console, the REST API or MCP.
tags:
  - UI testing
  - UI capture
  - user flows
  - browser SDK
  - MCP
  - AI agent
keywords:
  - UI testing
  - UI capture
  - capture SDK
  - user flows
  - user journeys
  - session recording
  - ingest key
  - Keploy MCP
  - AI agent
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

Keploy UI Testing turns what real users do in your web app into Playwright tests. It's for teams that want end-to-end tests of the paths their users actually take, without writing those tests by hand.

1. **Record.** A small browser SDK, `@keploy/capture-sdk`, records each **visit** in your users' browsers and masks personal data before anything leaves the browser.
2. **Group.** Keploy splits each visit into **UI flows**, one for each page: the steps taken there and the network calls they made. It joins a visit's flows into its **journey**, the path the visit took through your pages, and counts each journey's share of sessions.
3. **Replay.** `keploy ui run` replays the most common journeys as Playwright tests, with the recorded network calls mocked.

You read flows and journeys in the Keploy Console, over the REST API, or from a coding agent through MCP. [Keploy terms](/docs/concepts/keploy-terms/) explains the words these pages use.

**New here?** The [Console quickstart](../ui-capture/quickstart-dashboard.md) records your first flows from a sample shop in about 10 minutes, and the [walkthrough](../ui-capture/walkthrough-dashboard.md) goes on to journeys.

:::note Beta
UI Testing is in beta. Recording visits, viewing flows and journeys, and replaying journeys as Playwright tests with `keploy ui run` (`keploy` CLI `v3.9.24+`, Linux and macOS) all work today: see [What works today](#what-works-today).
:::

<AgentPrompt>

I want to set up Keploy UI Testing on my own web app, from nothing to my first UI flows in the Keploy Console. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it and the Install the SDK page it links.

1. Check my setup before you change anything: my framework and bundler (React and Vite, Next.js App Router, plain HTML with no bundler, or another bundler), my package manager, my Node.js version, where my app starts, and whether `@keploy/capture-sdk` is already installed. Install it yourself as a runtime dependency with `npm install @keploy/capture-sdk` (or the same package with my package manager), and tell me what you installed.
2. Ask me only what you can't find out yourself, and explain each choice in one line: whether I use Keploy Cloud (endpoint `https://api.keploy.io/ui/v1/ingest`) or self-host (my API server's URL followed by `/ui/v1/ingest`), which Keploy app to record into (one app per environment, so staging or CI visits stay out of production's journeys), and whether to keep the default `privacyMode: "balanced"` or use `"strict"` for a public site.
3. Ask me to sign in at https://app.keploy.io, select the app in the header, open **UI Testing → UI Flows**, click **Create ingest key**, and copy the key at once: it is shown only once. Only an ingest key goes in my frontend; a personal access token does not work there.
4. Add the SDK as https://keploy.io/docs/ui-capture/install-sdk/ shows for my framework: the endpoint and key in my build's configuration (check that git ignores the env file), and a module that calls `KeployCapture.init` once with `endpoint`, `apiKey`, my privacy mode and an `onError` that returns early on `KUI_E_CAPTURE_DECLINED`. Import it before my app's own code, never from a React `useEffect`.
5. Build and run my app yourself, open it in a browser that sends neither Do Not Track nor Global Privacy Control (ask me to if you can't drive a browser), and click through a few pages. Check that a session id is logged and that each `POST` to `/ui/v1/ingest` is answered `200`.
6. A visit becomes flows 30 minutes after its last activity. To see flows sooner, close the tab and complete the visit as the Console quickstart shows: `curl -X POST https://api.keploy.io/ui/v1/sessions/SESSION_ID/complete -H "X-API-Key: INGEST_KEY"`.
7. Check it worked: under **3. Check that sessions arrive** in the Keploy Console, **Sessions received** and **Flows extracted** go up and the card says **Flows are ready**. The **Flows** tab lists a flow for each page visited, and a flow opens on its steps and network calls.
8. Tell me what you did and what changed, then offer the next step: replay my most common journeys as Playwright tests in CI with `keploy ui run` (https://keploy.io/docs/ui-capture/ci/).

Stop and ask me before you create an app or an ingest key, commit, push or deploy. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code, and never put an API key or a CI key into a file that git tracks (an ingest key is public by design and goes where the page shows).

</AgentPrompt>

## How UI capture works {#how-ui-capture-works}

Keploy records visits with the capture SDK, turns each visit into flows and a journey, and replays the journeys as Playwright tests. [How UI Testing works](/docs/ui-testing/how-it-works/) walks through each step and defines **flow** and **journey**.

Each visit's flows are listed per app in the Console:

<img src="/docs/img/ui-capture/ui-capture-flows.webp" alt="The Flows tab's table of flows, each with its name, session, last update time and status, under the note that each route is its own flow since SDK 3.1.0" width="100%" />

Each flow is the sequence of steps a user took on one page, with the network calls those steps made:

<img src="/docs/img/ui-capture/ui-capture-flow-detail.webp" alt="A flow's Step Timeline, with a masked search typed into the search box and the clicks that followed, beside its Network Calls" width="100%" />

## What works today {#what-works-today}

| What                                               | Status | Where                                                                                              |
| -------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------- |
| Recording visits, masking in the browser           | Beta   | `@keploy/capture-sdk` 3.3.3                                                                        |
| Flows: each page's steps and network calls         | Beta   | Console **Flows** tab; REST and MCP (`listUIFlows`, `getUIFlow`)                                   |
| Journeys, and the share of sessions that took each | Beta   | Console **Journeys** tab; REST and MCP (`uiJourneys`, `uiJourneyImpact`)                           |
| Replaying journeys as Playwright tests, with mocks | Beta   | `keploy` CLI `v3.9.24+` on Linux and macOS ([`keploy ui run`](../ui-capture/cli.md#keploy-ui-run)) |

[Features and availability](../ui-capture/features.md) lists every feature, where you use it and its status. The SDK only records: generating and running tests is handled by the `keploy` CLI (`keploy ui run`), locally or in CI, with recorded network calls mocked so no live backend is required. (Clicking **Generate Test** on a flow's page in the Console only creates a `PENDING` test run record; use `keploy ui run` to execute and upload journey runs.)

## Set up UI capture

You can set it up three ways, and they produce the same result: an ingest key for your app, and the SDK in your frontend.

### In the Keploy Console {#set-up-ui-capture-in-the-dashboard}

Open **UI Testing → UI Flows**, select your app in the header, and follow the setup card: create an ingest key, add the SDK, and check that sessions arrive. The [Console quickstart](../ui-capture/quickstart-dashboard.md) walks through it with a sample shop, and the [walkthrough](../ui-capture/walkthrough-dashboard.md) continues to flows and journeys.

### With the REST API {#set-up-ui-capture-with-the-rest-api}

Every step is available on the [Keploy Public API](./public-api.md) at `https://api.keploy.io/client/v1`. You need an API key: `write` scope to create or revoke an ingest key, `read` scope to read capture status, flows and journeys. One call mints an ingest key and returns the SDK's endpoint, its install command and an `init` snippet with the key in it:

```bash
curl -X POST "https://api.keploy.io/client/v1/apps/APP_ID/ui/ingest-keys" \
  -H "Authorization: Bearer kep_YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "storefront prod"}'
```

Replace `APP_ID` with your Keploy app's ID.

The [REST API reference](../ui-capture/rest-api.md) covers each call, from minting and revoking ingest keys to capture status, flows, journeys and test runs, with the answers it returns.

### From an AI agent (MCP) {#set-up-ui-capture-from-an-ai-agent-mcp}

Every UI capture endpoint is also a tool on the Keploy MCP server at `https://api.keploy.io/client/v1/mcp`, so an AI agent such as Claude Code, Cursor or Codex can set up capture in your frontend and tell you when the first flows are ready. The [AI agent quickstart](../ui-capture/quickstart-agent.md) connects your agent and walks through what it does, and [MCP tools](../ui-capture/mcp-tools.md) lists the tools.

## Install the SDK {#install-the-sdk}

Install the package as a runtime dependency. Its only dependency is `rrweb`.

```bash
npm install @keploy/capture-sdk
```

Call `init` once, as early in your app's startup as you can, in code that runs in the browser:

```ts
import {KeployCapture} from "@keploy/capture-sdk";

await KeployCapture.init({
  endpoint: "https://api.keploy.io/ui/v1/ingest",
  apiKey: "<your app's UI ingest key>",
});
```

Use the `endpoint` the setup card or the API gives you. It is `https://api.keploy.io/ui/v1/ingest` on Keploy Cloud, and your own API server's URL followed by `/ui/v1/ingest` when you self-host. A self-hosted API server builds it from its `API_SERVER_URL`; if that isn't set to the server's public URL, the API returns an empty `endpoint` and says so in `next`, rather than guessing.

- **Early, and once.** `init` patches `fetch` and `XMLHttpRequest` synchronously before rrweb finishes loading and holds those events until rrweb loads, so requests your app fires right after `init` are recorded (in SDK 3.1.0 and earlier, requests made while rrweb loaded were missed). Requests made before `init` is called are still not recorded, so start `init` before your app's own code runs. Call it once per page load, not per route: a second `init` returns the same capture.
- **Per framework.** [Install the SDK](../ui-capture/install-sdk.md) shows the call in a React and Vite app, a Next.js App Router app and plain HTML pages with no bundler, from the [UI capture sample shops](https://github.com/keploy/samples-typescript). [Bundlers and frameworks](../ui-capture/bundlers.md) says what webpack, Parcel, esbuild and a page with no bundler need, and [Content-Security-Policy and workers](../ui-capture/csp-and-workers.md) what a CSP must allow.

### SDK options {#sdk-options}

`endpoint` and `apiKey` are the only required options. Every other option has a default: `privacyMode: "balanced"`, `sampleRate: 1`, sessions of at most 10 minutes, and Do Not Track and Global Privacy Control honoured. [SDK options and API](../ui-capture/sdk-reference.md#captureconfig) lists each option with its type and default, the `KeployCapture` methods, and the errors `onError` receives.

## Privacy at a glance {#what-the-sdk-records-and-what-it-masks}

Masking happens in the browser, before anything is sent, so Keploy's server never sees the original.

- **Typed values** are masked in every input, textarea and select under `"balanced"` (the default) and `"strict"`. Password and hidden fields are masked in every mode, `"off"` included. The values of radio buttons, checkboxes and buttons are not typed and are recorded under `"balanced"` and `"off"`; to leave such an element out of the recording, list it in `privacy.blockSelectors`.
- **Visible text** is recorded under `"balanced"`, except inside `maskSelectors`. `"strict"` masks all of it. Strict still records `data-testid` values as written, so never build one from user data.
- **Network calls** are recorded with their method, URL, status, headers and bodies. The values of the `Authorization`, `Cookie`, `Set-Cookie`, `X-API-Key`, `X-Auth-Token` and `Proxy-Authorization` headers, and of any header whose name reads as a credential's, are always replaced with `[REDACTED]`. Bodies are redacted by structure: a value under a credential's name is replaced. `privacy.maskNetworkBodies: true` replaces every body with `[MASKED]`, `"strict"` sets it, and `networkCapture: false` records no call.
- **A body the SDK could not redact** is never recorded in the clear: it is recorded as not captured. [`KUI_E_BODY_WORKER_UNAVAILABLE`](../ui-capture/errors.md#kui-e-body-worker-unavailable) describes both markers.
- **Visitors who send Do Not Track or Global Privacy Control** are not recorded, by default.

The Keploy Console shows a flow's recorded URLs and calls to people on your team who can view the app. The [REST API and MCP](../ui-capture/agents.md#what-an-agent-sees) return less.

[Privacy and masking](../ui-capture/privacy.md) covers every rule, and what each mode still records.

## Limitations {#limitations}

- **A visit ends after 30 minutes without activity.** A visitor who comes back to the same tab after that is not recorded again until the page reloads, unless you set `continuous: true`, which starts a new session at the visitor's next click, tap or key press.
- **A session lasts at most `maxSessionDuration`**, 10 minutes by default. Set `continuous: true` to keep capturing for the life of the page.
- **Requests made before `init` is called are not recorded** (in SDK 3.1.0 and earlier, requests made while rrweb was still loading were missed too). See [Install the SDK](#install-the-sdk).
- **A site whose links load pages records each page load as its own session**, so its journeys never span a page load. A single-page app's route changes stay in one session.
- **Sampling is per page load, not per user.** The SDK carries no user identity, so journey figures are shares of sessions, not of people.
- **Replaying journeys as Playwright tests is in beta** via `keploy ui run` in the `keploy` CLI (`v3.9.24+`). See [What works today](#what-works-today) and [UI Testing CLI reference](../ui-capture/cli.md#keploy-ui-run).

[Sessions and sampling](../ui-capture/sessions-and-sampling.md) explains when a session starts and ends, and [Limits and sizes](../ui-capture/limits.md) lists every limit.

## Troubleshooting {#troubleshooting}

[Troubleshooting](../ui-capture/troubleshooting.md) lists what goes wrong most often, each with its cause and fix: nothing arriving, sessions in another app, visits that have not become flows, cut bodies, build errors, and what agents and the Keploy Console run into. An SDK error or warning names a `KUI_E_` code, and [UI Capture errors and warnings](../ui-capture/errors.md) explains each one: what happened, why, and how to fix it.

## Where did a section go? {#where-did-a-section-go}

This page used to be the whole UI capture guide. Each of the old guide's sections, and where it is now:

| Section of the old guide                 | Now in                                                                                               |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| How UI Capture works                     | [How UI capture works](#how-ui-capture-works), on this page                                          |
| Before you begin                         | [Console quickstart: Before you begin](../ui-capture/quickstart-dashboard.md#before-you-begin)       |
| Set up UI Capture in the dashboard       | [Console quickstart](../ui-capture/quickstart-dashboard.md)                                          |
| Install the SDK                          | [Install the SDK](../ui-capture/install-sdk.md)                                                      |
| SDK options                              | [SDK options and API: CaptureConfig](../ui-capture/sdk-reference.md#captureconfig)                   |
| What the SDK records, and what it masks  | [Privacy and masking](../ui-capture/privacy.md)                                                      |
| Set up UI Capture with the REST API      | [REST API](../ui-capture/rest-api.md)                                                                |
| Create an ingest key                     | [REST API: Create an ingest key](../ui-capture/rest-api.md#create-an-ingest-key)                     |
| Check that capture is working            | [REST API: Capture status](../ui-capture/rest-api.md#capture-status)                                 |
| Read the flows                           | [REST API: List flows](../ui-capture/rest-api.md#list-flows)                                         |
| Manage ingest keys                       | [REST API: List ingest keys](../ui-capture/rest-api.md#list-ingest-keys)                             |
| Set up UI Capture from an AI agent (MCP) | [AI agent quickstart](../ui-capture/quickstart-agent.md) and [MCP tools](../ui-capture/mcp-tools.md) |
| What an agent sees                       | [Operate UI capture from an AI agent](../ui-capture/agents.md#what-an-agent-sees)                    |
| Limitations                              | [Limitations](#limitations), on this page, and [Limits and sizes](../ui-capture/limits.md)           |
| Troubleshooting                          | [Troubleshooting](../ui-capture/troubleshooting.md)                                                  |

## Related

- [Console quickstart](../ui-capture/quickstart-dashboard.md)
- [From first visit to journeys](../ui-capture/walkthrough-dashboard.md)
- [UI Capture errors and warnings](../ui-capture/errors.md)
- [@keploy/capture-sdk 3.3.3 release notes](../ui-capture/capture-sdk-3-3-3-release-notes.md)
- [@keploy/capture-sdk 3.3.2 release notes](../ui-capture/capture-sdk-3-3-2-release-notes.md)
- [@keploy/capture-sdk 3.3.1 release notes](../ui-capture/capture-sdk-3-3-1-release-notes.md)
- [@keploy/capture-sdk 3.3.0 release notes](../ui-capture/capture-sdk-3-3-0-release-notes.md)
- [@keploy/capture-sdk 3.2.0 release notes](../ui-capture/capture-sdk-3-2-0-release-notes.md)
- [@keploy/capture-sdk 3.1.0 release notes](../ui-capture/capture-sdk-3-1-0-release-notes.md)
- [AI agent quickstart](../ui-capture/quickstart-agent.md)
- [Troubleshooting](../ui-capture/troubleshooting.md)
