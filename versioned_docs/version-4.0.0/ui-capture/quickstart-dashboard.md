---
id: quickstart-dashboard
title: "UI Testing quickstart: record your first flows in the Keploy Console"
sidebar_label: "Quickstart: Console"
description: Record visits to a sample React shop with the Keploy capture SDK and read them as UI flows in the Keploy Console, in about 10 minutes.
tags:
  - UI testing
  - UI capture
  - quickstart
keywords:
  - UI capture quickstart
  - capture SDK
  - ingest key
  - UI flows
  - React
  - Keploy Console
---

import HowTo from '@site/src/components/HowTo';
import ProductTier from '@site/src/components/ProductTier';

<HowTo
name="Record your first UI flows with Keploy UI Testing"
description="Create an ingest key in the Keploy Console, add it to a sample React shop that runs the Keploy capture SDK, record five scripted visits, and read each visit as UI flows in the Console."
totalTime="PT10M"
estimatedCost={{currency: "USD", value: "0"}}
tools={["Node.js 22.22 or later", "npm", "git", "A browser"]}
visible={false}
steps={[
{
name: "Get the sample shop",
text: "Clone keploy/samples-typescript, open ui-capture-react-shop, copy .env.example to .env and run npm ci.",
url: "#get-the-sample-shop",
},
{
name: "Open UI Testing → UI Flows",
text: "In app.keploy.io, select your app in the header and open UI Testing → UI Flows in the left navigation. The setup card says Connect and your app's name.",
url: "#open-ui-flows",
},
{
name: "Create an ingest key",
text: "Under 1. Create an ingest key, click Create ingest key and copy the key. It is shown only once.",
url: "#create-an-ingest-key",
},
{
name: "Add the key to the shop",
text: "Put the key in the shop's .env as VITE_KEPLOY_INGEST_KEY. The shop's src/keploy.ts calls KeployCapture.init with it.",
url: "#add-the-key-to-the-shop",
},
{
name: "Record visits to the shop",
text: "Run npm run build and npm run preview. In a second terminal, run npx playwright install chromium once, then npm run demo:visits. It drives five scripted visits in a headless Chromium and completes each one, so Keploy turns it into flows within a minute or two.",
url: "#use-the-shop",
},
{
name: "Watch the sessions arrive",
text: "Under 3. Check that sessions arrive, Sessions received counts your visits, and Flows extracted goes up as each completed visit becomes flows. A visit you make by hand becomes flows 30 minutes after its last activity, unless you complete it with POST /ui/v1/sessions/<session id>/complete.",
url: "#watch-the-sessions-arrive",
},
{
name: "See your flows",
text: "When the card says Flows are ready, open the Flows tab and click a flow to see its steps and network calls.",
url: "#see-your-flows",
},
]}
/>

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

In this quickstart you add the Keploy capture SDK's ingest key to a small React shop, record visits to it with the shop's demo script, and read each visit as **UI flows** in the Keploy Console: the steps taken on each page and the network calls those steps made. It takes about 10 minutes. The same steps work for your own web app. New to UI Testing? [Learn how it works](/docs/running-keploy/ui-capture/) first.

<QuickstartSummary
time="About 10 minutes"
needs={<>A Keploy account and an app to record into; Node.js 22.22 or later, npm and git. See <a href="#before-you-begin">Before you begin</a>.</>}
done={<>The Console's <strong>Flows</strong> tab lists your visits' flows, and a flow opens on its steps and network calls.</>}
/>

:::note Beta
UI Testing is in beta. This quickstart covers setting up capture and reading your first flows in the Console; to replay journeys as Playwright tests afterward, see [`keploy ui run`](./cli.md#keploy-ui-run) and [what works today](../running-keploy/ui-capture.md#what-works-today).
:::

<AgentPrompt>

I want to record my first UI flows with Keploy's sample React shop and read them in the Keploy Console. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: Node.js 22.22 or later, npm and git (`node --version`, `npm --version`, `git --version`). If one is missing or too old, tell me and offer to install it with the version manager or package manager I already use. Then clone `https://github.com/keploy/samples-typescript`, go to `ui-capture-react-shop`, copy `.env.example` to `.env`, run `npm ci`, and tell me what you installed.
2. Ask me only what you can't find out yourself, and explain each choice in one line: whether I use Keploy Cloud or self-host Keploy (self-hosted needs the endpoint from the setup card's snippet, my API server's URL followed by `/ui/v1/ingest`), and whether I already have an app in the Keploy Console to record into. If I have none, help me create one with this page's `POST https://api.keploy.io/client/v1/apps` call and a token with the **Write** scope that I generate under **Settings → API Keys**, and tell me an app's name can't be changed later.
3. Ask me to sign in at https://app.keploy.io, select the app in the header, open **UI Testing → UI Flows**, and under **1. Create an ingest key** click **Create ingest key** (I need `testgen:run` on the app). Tell me to copy the key at once: it is shown only once.
4. Check with `git check-ignore .env` that git ignores `.env`, then put the key in it as `VITE_KEPLOY_INGEST_KEY`, with `VITE_KEPLOY_INGEST_ENDPOINT=https://api.keploy.io/ui/v1/ingest` (or my self-hosted endpoint).
5. Run `npm run build`, then start `npm run preview` in the background (it serves `http://localhost:4173`; don't use `npm run dev`). In a second terminal, run `npx playwright install chromium` once, then `npm run demo:visits`. Show me the output and check it prints five lines like `visit 1/5: / > /products > /cart > /checkout -- session ... completed`.
6. Ask me to watch **3. Check that sessions arrive** in the Keploy Console: **Sessions received** should reach five, and **Flows extracted** should go up within a minute or two.
7. Check it worked: the card says **Flows are ready**, the **Flows** tab lists flows such as `Fill on /products` or `Click on /cart`, and a flow opens on its **Step Timeline** and **Network Calls**, with the typed search masked.
8. Tell me what you did and what changed, then offer the next step: add the SDK to my own app (https://keploy.io/docs/ui-capture/install-sdk/), then replay journeys in CI (https://keploy.io/docs/ui-capture/ci/).

Stop and ask me before you create an app or an ingest key, commit, or push. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code, and never put an API key or a CI key into a file that git tracks (an ingest key is public by design and goes where the page shows).

</AgentPrompt>

## Before you begin

- A Keploy account. Sign in at [app.keploy.io](https://app.keploy.io).
- An app to record into. UI Testing records into the app you select in the Console's header. If you have none, create one with the [Public API](../running-keploy/public-api.md): generate a token with the **Write** scope under **Settings → API Keys → Generate new token**, then run:

  ```bash
  curl -X POST https://api.keploy.io/client/v1/apps \
    -H "Authorization: Bearer kep_YOUR_API_KEY" \
    -H "Content-Type: application/json" \
    -d '{"name": "docs-demo-shop"}'
  ```

  An app's name cannot be changed later, and two apps cannot share one.

- Permission to run test generation on the app (`testgen:run`), which creating an ingest key needs. Viewing capture status and flows needs only view access to the app (`app:view`).
- Node.js 22.22 or later, npm and git, for the sample shop.

## 1. Get the sample shop {#get-the-sample-shop}

The [React sample shop](https://github.com/keploy/samples-typescript/tree/main/ui-capture-react-shop) is a small shop built with React, Vite and React Router: Home, Products with a search box, Cart, Checkout and About. Its API runs inside Vite, so there is nothing else to start.

```bash
git clone https://github.com/keploy/samples-typescript && cd samples-typescript/ui-capture-react-shop
cp .env.example .env
npm ci
```

## 2. Open UI Testing → UI Flows {#open-ui-flows}

In the [Keploy Console](https://app.keploy.io), select your app in the header, then open **UI Testing → UI Flows** in the left navigation.

<img src="/docs/img/ui-capture/ui-capture-nav.webp" alt="The left navigation's UI Testing section, with its UI Flows item and a Beta label" width="320" />

An app with no flows yet opens on **Capture real user flows from your web app**, with a setup card titled **Connect** and your app's name. Its three steps are the rest of this quickstart. Once the app has flows, the same card is under the **Setup** tab.

<img src="/docs/img/ui-capture/ui-capture-setup-card.webp" alt="The setup card for an app with no ingest key: 1. Create an ingest key, 2. Add the SDK to your app, 3. Check that sessions arrive with no sessions yet, the empty Ingest keys list, and how to set this up with an AI agent or a script" width="100%" />

## 3. Create an ingest key {#create-an-ingest-key}

The SDK sends what it records with an **ingest key**. An ingest key can only post recordings into this one app, so it is safe to ship in your page's JavaScript. A personal access token does not work in its place.

1. Under **1. Create an ingest key**, optionally type a name for the key, for example `production web`. Without one, the key is named `web` and today's date.
2. Click **Create ingest key**. If you signed in more than 15 minutes ago, Keploy first asks you to **Confirm it's you**: click **Sign in again** and sign in.
3. Copy the key. **Copy this key now — it is shown only once.** The snippet under **2. Add the SDK to your app** now contains it, with the ingest endpoint for your Keploy server.

<img src="/docs/img/ui-capture/ui-capture-key-created.webp" alt="The setup card after Create ingest key: the new key in a box that says it is shown only once, the install command, an init snippet with the endpoint and the key filled in, and the key listed under Ingest keys" width="100%" />

The key in the screenshot is blanked.

## 4. Add the key to the shop {#add-the-key-to-the-shop}

Put the key in the shop's `.env`, in place of `kep_YOUR_INGEST_KEY`:

```bash title=".env"
VITE_KEPLOY_INGEST_ENDPOINT=https://api.keploy.io/ui/v1/ingest
VITE_KEPLOY_INGEST_KEY=kep_YOUR_INGEST_KEY
```

The endpoint is Keploy Cloud's. If you self-host Keploy, use the endpoint in the card's snippet: your API server's URL followed by `/ui/v1/ingest`.

The shop already does what the card's step 2 says. It installs `@keploy/capture-sdk`, and `src/main.tsx` imports `src/keploy.ts` before anything else, so the capture starts before the app's own code runs. `src/keploy.ts` calls `KeployCapture.init` once, with the endpoint and key from `.env`:

```ts title="src/keploy.ts (excerpt)"
await KeployCapture.init({
  endpoint,
  apiKey,
  // The default, written out: every typed value is masked, and the page's
  // visible text is kept. "strict" also masks all visible text and records
  // no request or response body.
  privacyMode: "balanced",
  privacy: {
    // Text that repeats what the shopper typed: the order confirmation
    // shows their email, so its text is masked.
    maskSelectors: ["[data-testid=order-confirmation]"],
    // Never recorded: the reviews (people's names) are replaced by an
    // empty box of the same size.
    blockSelectors: ["[data-testid=reviews]"],
    // A route whose path holds a credential, such as an invite link, is
    // declared so its value is kept out of every event. The shop has none:
    // secretRoutes: ["/invites/:key"],
  },
  onError(err) {
    // The visitor's browser sends Do Not Track or Global Privacy Control:
    // nothing is recorded, and nothing needs fixing.
    if (err.code === "KUI_E_CAPTURE_DECLINED") return;
    console.error(`[shop] Keploy UI capture stopped: ${err.code}`, err.message);
  },
});
```

The card's snippet sets only `endpoint` and `apiKey`. The shop also writes out `privacyMode: "balanced"`, which is the default: every typed value is masked in the browser, and the page's visible text is kept. For a public site, consider `"strict"`, which records no page text.

## 5. Record visits to the shop {#use-the-shop}

Build the shop and serve the build:

```bash
npm run build && npm run preview  # http://localhost:4173
```

The production build is used because `npm run dev` runs React's development checks, which make every request twice, and the recording would show both.

In a second terminal, in the same folder, install Playwright's Chromium once, then run the shop's demo script:

```bash
npx playwright install chromium   # once
npm run demo:visits
```

`npm run demo:visits` drives five visits through the shop in a headless Chromium, using the endpoint and key from `.env`. It stays six seconds on each page, so that each page's calls stay in that page's flow. It then ends each visit and marks it complete (`POST /ui/v1/sessions/<session id>/complete`, with the key), so Keploy turns it into flows within a minute or two instead of after 30 idle minutes. Each visit is printed with its session:

```text
visit 1/5: / > /products > /cart > /checkout -- session 5f0c… completed
```

The visits type only made-up data: the catalogue word `kettle` and the address `shopper@example.com`. The [walkthrough](./walkthrough-dashboard.md#record-five-visits) lists the five paths they take.

### Or shop by hand {#shop-by-hand}

Open `http://localhost:4173` and shop: open **Products**, search for `kettle`, click **Add to cart**, open **Cart**, then **Checkout**.

<img src="/docs/img/ui-capture/ui-capture-demo-shop.webp" alt="The sample shop's Products page after a search for kettle, with the kettle added to the cart" width="100%" />

To check that the SDK is recording, open the browser's developer tools:

- the console says `[shop] Keploy UI capture is recording session <id>`;
- while you click around, the **Network** tab shows a `POST` to `/ui/v1/ingest` every few seconds, answered `200`.

A visit you make by hand becomes flows 30 minutes after its last activity. To see its flows sooner, complete it as the next step shows.

## 6. Watch the sessions arrive {#watch-the-sessions-arrive}

Back in the Keploy Console, the card's **3. Check that sessions arrive** counts what has reached Keploy. It checks again every 30 seconds; the refresh icon next to the heading checks at once.

- **Sessions received** counts visits. One visit is one page load of the shop, its route changes included. After the demo script, it counts five.
- **Last activity** is when the SDK last sent anything.
- **Flows extracted** goes up once a visit has ended and Keploy has turned it into flows. For the demo script's completed visits, that is within a minute or two.

While a visit is still recording, the card counts its session and no flows yet:

<img src="/docs/img/ui-capture/ui-capture-status-recording.webp" alt="Check that sessions arrive, with one session received, the time of its last activity, no flows extracted yet, and the line saying each visit becomes flows about 30 minutes after its last activity" width="100%" />

**If you shopped by hand**, a visit ends after 30 minutes without activity, and its flows follow within a few minutes. To see flows sooner, end the visit yourself. Copy its session id from the console line in the previous step, close the shop's tab (the SDK sends what it still holds as the page is left), then complete the session with the ingest key in `X-API-Key`:

```bash
curl -X POST https://api.keploy.io/ui/v1/sessions/<session id>/complete \
  -H "X-API-Key: kep_YOUR_INGEST_KEY"
```

Its flows follow within a minute or two. A tab left open on the completed session is refused at its next batch, and its capture ends with [`KUI_E_SESSION_CONFLICT`](./errors.md#kui-e-session-conflict).

## 7. See your flows {#see-your-flows}

When the first flows exist, the line under the counts says **Flows are ready — see the Flows tab.** and the page switches to its tabs on its own. The **Setup** tab keeps the card.

<img src="/docs/img/ui-capture/ui-capture-status.webp" alt="Check that sessions arrive once flows exist: sessions received, the time of the last activity, flows extracted, and the line Flows are ready — see the Flows tab" width="100%" />

Open the **Flows** tab. Each row is one flow, with the session it came from, when it was last updated and its status. Since SDK 3.1.0 each route a visitor opens is its own flow, so one visit to Products, Cart and Checkout makes a flow for each page. Flow names are made from what happened and where, such as `Fill on /products` or `Click on /cart`.

<img src="/docs/img/ui-capture/ui-capture-flows.webp" alt="The Flows tab's table of flows, each with its name, session, last update time and status, under the note that each route is its own flow since SDK 3.1.0" width="100%" />

Click a flow to open it. Its **Step Timeline** lists each step with its time and page, and **Network Calls** lists each call the steps made, with its method, URL, status and time. What you typed is masked: the search for `kettle` shows as six asterisks.

<img src="/docs/img/ui-capture/ui-capture-flow-detail.webp" alt="A flow's Step Timeline, with a masked search typed into the search box and the clicks that followed, beside its Network Calls: the product search and adding to the cart" width="100%" />

## Some visitors never show up {#some-visitors-never-show-up}

The SDK honours Do Not Track and Global Privacy Control by default (`honorPrivacySignals: true`). When a visitor's browser sends either signal, `init()` records, patches and sends nothing for that visitor, and the SDK reports [`KUI_E_CAPTURE_DECLINED`](./errors.md#kui-e-capture-declined) to `onError` and once in the console. Brave and DuckDuckGo send Global Privacy Control by default, so visits from those browsers never appear.

This is not an error to fix. Keep `KUI_E_CAPTURE_DECLINED` out of your error tracking, as the shop's `onError` does. Set `honorPrivacySignals: false` only where your site has its own lawful basis to record such visitors and says so in its privacy policy.

## Next steps

- [From first visit to journeys](./walkthrough-dashboard.md): follow the five visits through capture status, flows and journeys, read the same data from a script, and clean up.
- [Install the SDK in your own app](./install-sdk.md): the same `init` call, in a React and Vite app, a Next.js app or plain HTML pages.
- [UI Capture errors and warnings](./errors.md): what each `KUI_E_` code the SDK reports means and how to fix it.
- [Replay journeys in CI](./ci.md): run `keploy ui run` on every pull request to replay your most common user journeys as Playwright tests against a preview or staging build, and check that each build still records visits.

## Related

- [UI Testing overview](../running-keploy/ui-capture.md)
- [From first visit to journeys](./walkthrough-dashboard.md)
- [UI Capture errors and warnings](./errors.md)
- [@keploy/capture-sdk 3.1.0 release notes](./capture-sdk-3-1-0-release-notes.md)
- [Keploy Public API](../running-keploy/public-api.md)
