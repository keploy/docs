---
id: how-it-works
title: How UI Testing works
sidebar_label: How it works
description: "Who Keploy UI Testing is for and how it works: the capture SDK records real user sessions in your web app, Keploy turns them into flows and journeys, and keploy ui run replays the journeys as Playwright tests with the network calls mocked."
keywords:
  - ui testing
  - capture sdk
  - user flows
  - session recording
---

Keploy UI Testing builds UI tests from what real users do in your web app. It's for teams that want end-to-end tests of the paths their users actually take, without writing and maintaining those tests by hand.

A small SDK in your web app records each visit in the browser. Keploy turns the visits into **flows** and **journeys**, picks the journeys most sessions take, and replays them as Playwright tests against a build of your frontend, with the recorded network calls mocked.

Two terms you'll meet on every page:

- **Flow:** what a user did on one page: the steps they took (clicks, typing, navigation) and the network calls those steps made. Each page of a visit is its own flow, a route change in a single-page app included.
- **Journey:** the path a visit took through your pages, in order: its flows chained together. Each journey comes with the share of sessions that took it, so you see which paths matter most.

<Lifecycle steps={[
{title: "Create an ingest key", text: "for a Keploy app; it can only post recordings into that app"},
{title: "Add the capture SDK", text: "it records pages and fetch/XHR calls, and masks what users type"},
{title: "Keploy builds flows and journeys", text: "after 30 minutes without activity, usually within minutes"},
{title: "Read them", text: "in the Console, over the REST API, or from an agent through MCP"},
{title: "Replay journeys as tests", text: "keploy ui run replays them as Playwright tests, with mocks"},
]} />

1. **Create an ingest key** for a Keploy app. The key connects the SDK to that one app. It can only post recordings into it, so it's safe to ship in your page's JavaScript. See [Ingest keys and environments](/docs/ui-capture/ingest-keys/).
2. **Add the capture SDK** (`@keploy/capture-sdk`) to your web app. It runs in your users' browsers, records the page with [rrweb](https://github.com/rrweb-io/rrweb) and every `fetch` and `XMLHttpRequest` call the page makes, masks personal data in the browser, and posts the recording to Keploy's `/ui/v1/ingest` in batches.
3. **Keploy ends the visit and extracts its flows.** A visit ends after 30 minutes without activity, or at once when it's completed with `POST /ui/v1/sessions/<session id>/complete`. Keploy then extracts the visit's flows, usually within a few minutes.
4. **Keploy chains the flows into a journey.** Each page of a visit is its own flow, a route change in a single-page app included, and a visit's flows, in order, are its journey. Every journey figure counts sessions: one page load of your app, its in-app navigation included.
5. **Read them** in the Console under **UI Testing → UI Flows**, over the REST API, or from an agent through MCP.
6. **Replay the journeys as tests.** `keploy ui run` replays the journeys Keploy selected as Playwright tests, against a build of your frontend that you serve locally or in CI. Every recorded network call is answered from the recording, so no backend needs to run. Replay is in beta, on Linux and macOS, with `keploy` CLI 3.9.24 or later. See [Journeys and replay](/docs/ui-capture/journeys/).

## UI Testing, or Universal Mocker with Playwright?

Both run Playwright tests without a backend. They differ in where the tests come from.

|                      | UI Testing                                                   | Universal Mocker with Playwright                                           |
| -------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Who writes the tests | Keploy generates them from real users' sessions              | You write and run your own Playwright tests                                |
| What Keploy adds     | The tests, and mocks of the network calls they make          | Mocks of the API calls your tests make                                     |
| Pick it when         | You want tests of what users really do, without writing them | You already have a Playwright suite and want it to run without its backend |

See the [Playwright quickstart](/docs/universal-mocker/quickstarts/playwright/) for the Universal Mocker side.

## Next steps

<CardGrid>
  <Card title="Console quickstart" href="/docs/ui-capture/quickstart-dashboard/">
    Record visits to a sample shop and read them as UI flows, in about 10 minutes.
  </Card>
  <Card title="Install the SDK" href="/docs/ui-capture/install-sdk/">
    Every option for adding the capture SDK to your web app.
  </Card>
</CardGrid>
