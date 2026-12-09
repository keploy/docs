---
id: security
title: Security and data
sidebar_label: Security and data
description: "For a security or privacy review of Keploy UI Testing: what the capture SDK runs in your visitors' browsers, what leaves the browser and to which host, who can read the recordings, and the privacy controls you set."
keywords:
  - ui testing security
  - capture sdk privacy
  - ingest key
  - content-security-policy
  - pii masking
  - do not track
---

This page collects what a security or privacy reviewer asks about Keploy UI Testing before a web team adds the capture SDK to its app, with a link to the page that has the detail for each answer.

## What runs where

|                                         | Where it runs                                                                                                                                     | What it reaches                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Capture SDK (`@keploy/capture-sdk`)     | In your visitors' browsers, added to your app as a runtime dependency. Its only dependency is `rrweb`, and there is no script-tag build           | Only the `endpoint` you configure                                                                           |
| Ingest endpoint                         | `https://api.keploy.io/ui/v1/ingest` on Keploy Cloud. When you self-host, your API server's URL followed by `/ui/v1/ingest`                       | Takes only an ingest key, and any browser origin may call it                                                |
| Keploy Console, REST API and MCP server | REST at `https://api.keploy.io/client/v1` and MCP at `https://api.keploy.io/client/v1/mcp`. When you self-host, the same paths on your API server | Reads flows, journeys and test runs with a person's or a service account's key. An ingest key is refused    |
| `keploy` CLI (`keploy ui run`)          | Your machine or CI, on Linux and macOS                                                                                                            | Replays journeys against a build of your frontend that you serve. See [Running UI tests](#running-ui-tests) |

See [Install the SDK](/docs/ui-capture/install-sdk/) and the [REST API](/docs/ui-capture/rest-api/#ingest-endpoints).

### What the page must allow

If your site sends a `Content-Security-Policy` header, it must allow three things. See [Content-Security-Policy and workers](/docs/ui-capture/csp-and-workers/#the-directives-it-needs).

- **`script-src`**: the SDK's chunks (rrweb, the body redaction code, the GraphQL code and, under `"strict"`, the attribute list), wherever your build serves them.
- **`worker-src 'self'`**: the body worker, which redacts bodies off the main thread. A browser runs a worker only from the page's own origin. It is a dedicated Web Worker, not a service worker.
- **`connect-src`**: the ingest endpoint's origin, `https://api.keploy.io` on Keploy Cloud.

A capture that masks every body (`privacyMode: "strict"` or `privacy.maskNetworkBodies: true`) loads neither the body code nor the worker. When a part is blocked:

- **rrweb blocked:** the capture ends before anything is sent.
- **Body worker blocked:** bodies are redacted on the main thread, up to 64 KiB each. A longer body is recorded cut.
- **Body redaction code blocked:** a body is recorded as not captured, never in the clear.

### Ingest keys

The SDK sends what it records with an ingest key, the `apiKey` you pass to `init()`. See [Ingest keys and environments](/docs/ui-capture/ingest-keys/).

| Question                       | Answer                                                                                                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What can it do                 | Post recordings into one Keploy app, and nothing else: no reads, and no other API. That is why it is safe to ship in your page's JavaScript                                                                                                           |
| Which routes take it           | `POST /ui/v1/ingest` and `POST /ui/v1/sessions/<session id>/complete`, in the `X-API-Key` header. It is refused everywhere else                                                                                                                       |
| Other Keploy keys in `apiKey`  | Refused on the ingest routes with `403`. Never put another kind of Keploy credential in `apiKey`                                                                                                                                                      |
| Which page may send it         | Any. A key records into its app whatever page sends it                                                                                                                                                                                                |
| Who owns it                    | The app, not the person who created it. It keeps working when that person leaves, and stops when the app is deleted                                                                                                                                   |
| Expiry                         | A key made in the Keploy Console never expires. Over the API, `ttlDays` sets 1 to 365 days. Expiry is checked on every request                                                                                                                        |
| Revoking                       | Pages that use a revoked key are refused within about 30 seconds. An app can have several active keys, so you can rotate without a gap                                                                                                                |
| Seeing the secret              | Shown once, when the key is created. The key list never returns it; it shows each key's prefix and last use                                                                                                                                           |
| Who can create or revoke a key | Someone with `testgen:run` on the app, as organization admins and App Admins have. In the Keploy Console, with a sign-in less than 15 minutes old; over the API, with a key that has the `write` scope. No service-account key can manage ingest keys |
| Rate limit                     | 6,000 ingest requests a minute per key, counted by each Keploy server                                                                                                                                                                                 |

**One app per environment.** An app's journeys are built from every session it receives. Give staging, preview and CI builds an app and an ingest key of their own, never production's. See [One app per environment](/docs/ui-capture/ingest-keys/#one-app-per-environment).

## What leaves the browser

Masking happens in the browser, before the SDK sends anything. Keploy's server never receives the original, so nothing can be unmasked later. The SDK sends nothing to anyone but your `endpoint`. See [Where masking happens](/docs/ui-capture/privacy/#where-masking-happens).

Each request to your `endpoint` carries:

- the session id, and a random `batchId`;
- a batch of events: rrweb's DOM events and the masked network calls, each with its method, URL, headers, bodies, status and duration;
- the page's metadata: its URL, the user agent, the viewport, the referrer, the language, the device pixel ratio and the start time;
- the SDK's name and version;
- a capture identity: the session id, the page's origin, a start time and a random nonce;
- the ingest key, in the `X-API-Key` header.

The SDK keeps nothing in cookies, `localStorage` or `sessionStorage`, and carries no identity of the visitor from one page load to the next. Every journey figure is a share of sessions, not of people. See [What leaves the browser](/docs/ui-capture/privacy/#what-leaves-the-browser).

**Network calls.** The SDK records every `fetch` and `XMLHttpRequest` call the page makes. WebSocket messages, `EventSource` streams and `navigator.sendBeacon` are not recorded, and neither are the SDK's own requests to your `endpoint`. Requests made before `init()` is called are not recorded. See [Network calls and bodies](/docs/ui-capture/network-and-bodies/).

**Bodies.** The SDK reads nothing of a body until the page does, and a body the page never reads is recorded as `[Response body not read by the page]`. A file in a `FormData` form is recorded as its name and size; its bytes are never read. A body the SDK could not redact is recorded as not captured, never in the clear. A cut JSON body is recorded as `[UNPARSEABLE_BODY_NOT_REDACTED]`, never partly redacted.

**Sampling and limits.**

| Setting                      | Default                            | What it does                                                                                  |
| ---------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------- |
| `sampleRate`                 | `1` (every page load)              | The fraction of page loads recorded. The rest record, patch and send nothing                  |
| `maxSessionDuration`         | 10 minutes                         | A session ends there, unless `continuous: true` starts the next one                           |
| `maxBodySize`                | 524,288 UTF-16 code units (512 KB) | How much of a body is recorded. A response whose `Content-Length` is larger is not downloaded |
| `batchSize`, `batchInterval` | 50 events, every 5,000 ms          | One batch per send, cut at 10 MiB                                                             |
| `maxQueueSize`               | 5,000 events, and 16 MiB           | Events held in memory unsent. Past it, events are dropped                                     |

The server caps one session at 256 MiB of events and 10,000 batches. See [Limits and sizes](/docs/ui-capture/limits/) and [Sessions and sampling](/docs/ui-capture/sessions-and-sampling/#sampling).

## Where recordings are stored, and who can read them

Keploy stores each recorded call's headers and bodies, as the SDK recorded them, with its flow, because a replay serves them. On Keploy Cloud, the SDK posts to `api.keploy.io`. When you self-host, it posts to your own API server. Keploy Cloud and a self-hosted Keploy run the same API server.

Each surface shows a different amount:

| Surface        | Who can read it                                                                                           | What it shows                                                                                                                                                                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Keploy Console | Everyone who can view the app (`app:view`)                                                                | A flow's steps, with a typed value as it was recorded (a masked one as asterisks), and its network calls with method, recorded URL with its query, status and time. The page shows no headers or bodies, but anyone who can view the app can read them through the Console's own API |
| REST API       | A key with the `read` scope whose owner has `app:view`, or a `UI_READER` service-account key for that app | Less than the Console: no typed values, no headers or bodies, no query strings, fragments or credentials in URLs, and a path segment that reads as a secret or personal data replaced with `REDACTED`                                                                                |
| MCP server     | The same keys, or an OAuth sign-in, whose token has the `read` and `write` scopes and never `admin`       | The same as the REST API: each tool returns the same answer as its REST operation                                                                                                                                                                                                    |

REST and MCP keep, as recorded, the page's paths otherwise, and the `data-testid` values, IDs and class names your developers wrote. If your app puts user data there, it reaches a coding agent. See [What an agent sees](/docs/ui-capture/agents/#what-an-agent-sees).

**Credentials for reading.** A person approves every credential a coding agent uses. A token minted by `keploy mcp-install` expires after 90 days and is kept in `~/.keploy/mcp.yaml`. With `--scope project`, Cursor and Codex get the token written into a file in your repo. Each API key may make 100 requests a minute. See [Credentials](/docs/ui-capture/agents/#credentials).

**How long they are kept.** Recordings have no retention setting. A journey plan is kept 14 days, and a plan reads the sessions of the last 30 days. These docs don't list a retention period for sessions and flows. For a retention commitment, ask Keploy. See [Features and availability](/docs/ui-capture/features/#not-available-yet).

**Deleting an app.** Deleting an app needs an API key with the `admin` scope, which only organization admins can give, and deletes the app's ingest keys too. See [Delete an app](/docs/ui-capture/rest-api/#delete-an-app).

## Privacy controls

See [Privacy and masking](/docs/ui-capture/privacy/) for every rule.

**Masked in every mode, `"off"` included:**

- `password` and `hidden` input values.
- JWTs and keys whose prefix names their provider (Keploy `kep_`, GitHub, Stripe, AWS and others), in the page's text and attributes.
- The values of the `Authorization`, `Cookie`, `Set-Cookie`, `X-API-Key`, `X-Auth-Token` and `Proxy-Authorization` headers, and of any header whose name reads as a credential's.
- A value under a credential's name, such as `password`, `token`, `secret`, `ssn` or `cvv`, in a JSON body, a form, a header or a URL parameter.
- In bodies: JWTs, provider keys, email addresses, US phone numbers, US social security numbers, IPv4 addresses and card numbers.

Dropped from every recorded URL: a user name and password, and a request's fragment.

**Controls you set:**

| Control                                      | What it does                                                                                                                                                                                                                                   | Default                           |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `privacyMode`                                | `"balanced"` masks every typed value and keeps visible text. `"strict"` also masks all visible text, blanks text attributes, records no request or response body and replaces every query value. `"off"` masks only password and hidden fields | `"balanced"`                      |
| `maskSelectors`, `unmaskSelectors`           | Mask, or keep in the clear, the text below the elements a CSS selector matches. Text only: no selector unmasks an input's value                                                                                                                | none                              |
| `privacy.blockSelectors`                     | Keeps matching elements out of the recording, as an empty box of the same size. Their network calls are still recorded                                                                                                                         | none                              |
| `privacy.maskNetworkBodies`                  | Records every request and response body as `[MASKED]`, without reading the response                                                                                                                                                            | `false` (`true` under `"strict"`) |
| `networkCapture`                             | `false` records the page only, with no network calls                                                                                                                                                                                           | `true`                            |
| `privacy.sensitiveHeaders`                   | Adds header names whose values are replaced with `[REDACTED]`. It cannot remove the six above                                                                                                                                                  | the six                           |
| `privacy.piiPatterns`                        | Your own regular expressions, run over headers and bodies, never over the page's text or URLs                                                                                                                                                  | none                              |
| `privacy.secretRoutes`, `privacy.keepRoutes` | Declare the URL path segments that are credentials, and those that are your app's own ids                                                                                                                                                      | none                              |
| `honorPrivacySignals`                        | Records, patches and sends nothing for a browser that sends Do Not Track or Global Privacy Control. Set `false` only where your site has its own lawful basis and says so in its privacy policy                                                | `true`                            |

Brave and DuckDuckGo send Global Privacy Control by default, so with the default setting their visits are never recorded. See [Visitors' privacy signals](/docs/ui-capture/privacy/#visitors-privacy-signals).

**Recorded as it is, so keep user data out of it:**

- URL paths, such as `/search/<term>`, in every mode.
- `id`, `class` and `data-testid` values, and a field's `name`, even under `"strict"`. Never build a `data-testid` from user data.
- Under `"balanced"` and `"off"`, query values whose name is not a credential's: an email address in a request's query is recorded.
- Under `"balanced"`, the parts of a body no rule covers, such as a shipping address.

The SDK finds credentials and personal data by their names, shapes and patterns, and cannot recognise every one. Use `"strict"` for a public site, `privacy.blockSelectors` for an area that must never be recorded, and `privacy.maskNetworkBodies` when no body should leave the browser. See [Recognition, not a guarantee](/docs/ui-capture/privacy/#recognition-not-a-guarantee).

**Consent.** For an app that imports the SDK only once a visitor's consent is known to be granted, see [Gate lazy-loaded capture with a fail-open boot barrier](/docs/ui-capture/install-sdk/#fail-open-boot-barrier).

**Test your settings.** The SDK exports its `PrivacyEngine`, so you can run the same masking on your own strings. See [Try your configuration](/docs/ui-capture/privacy/#try-your-configuration).

## Running UI tests

`keploy ui run` replays an app's journeys as Playwright tests, on your machine or in CI. See the [CLI reference](/docs/ui-capture/cli/#keploy-ui-run).

- **No live backend.** Every recorded network call is answered from the recording, so no live backend or database is needed.
- **Runs your own Playwright.** It uses your repository's own `@playwright/test` and Chromium.
- **What it writes.** Tests go to `<repo>/.keploy-ui-tests` and results to `<repo>/.keploy-ui-results`, each with its own `.gitignore`. By default it never writes `keploy.yml` into your repo.
- **What it uploads.** A run of the journey plan uploads its verdict to Keploy. `--journey` replays named journeys without creating or uploading a cloud test run, and `--bundle` replays local bundles without Keploy Cloud authentication.
- **Browser storage.** `--storage-state` seeds cookies and `localStorage` before each journey, and `<repo>/.keploy/ui-storage-state.json` is picked up on its own. A `--bundle` run also applies any `storageState` saved inside the bundle.
- **TLS.** `--ignore-https-errors`, off by default, lets Chromium load an app with an unverified TLS certificate.
- **Other origins.** Third-party analytics and widget requests are kept out of origin matching. `--strict-origins` turns off automatic aliasing of API origins.
- **In CI.** Don't put a personal API key in CI. Sign in with a `UI_RUNNER` service-account key in `KEPLOY_API_KEY`, which an organization admin approves. A `UI_READER` key only reads. See [Create a `UI_RUNNER` key](/docs/ui-capture/ci/#create-ui-runner-key).

## Related

- [Privacy and masking](/docs/ui-capture/privacy/)
- [Ingest keys and environments](/docs/ui-capture/ingest-keys/)
- [Content-Security-Policy and workers](/docs/ui-capture/csp-and-workers/)
- [What an agent sees](/docs/ui-capture/agents/#what-an-agent-sees)
- [Responsible disclosure](/docs/security/): how to report a security issue in Keploy
