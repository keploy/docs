---
id: how-it-works
title: How UI Testing works
sidebar_label: How it works
description: Record real user sessions in your web app with the Keploy capture SDK and turn them into UI flows you can read in the Console, over the REST API, or from a coding agent.
keywords:
  - ui testing
  - capture sdk
  - user flows
  - session recording
---

Keploy UI capture records how real users move through your web app and turns each visit into **UI flows**: the pages, the actions and the API calls behind them. You read the flows in the Console, or a coding agent reads them through the REST API or MCP.

<Lifecycle steps={[
{title: "Create an ingest key", text: "for a Keploy app; it can only post recordings into that app"},
{title: "Add the capture SDK", text: "it records pages and fetch/XHR calls, and masks what users type"},
{title: "Keploy extracts flows", text: "after 30 minutes without activity, usually within minutes"},
{title: "Read the flows", text: "in the Console, over the REST API, or from an agent through MCP"},
]} />

1. **Create an ingest key** for a Keploy app. It can only post recordings into that app, so it's safe to ship in your page's JavaScript.
2. **Add the capture SDK** (`@keploy/capture-sdk`) to your web app. It records the page and its `fetch`/`XMLHttpRequest` calls, masks what users type, and sends recordings to Keploy in small batches.
3. **Keploy extracts flows.** It ends a visit after 30 minutes without activity, then extracts the visit's flows, usually within a few minutes.
4. **Read the flows** in the Console, over the REST API, or from an agent through MCP.

## Next steps

<CardGrid>
  <Card title="Dashboard quickstart" href="/docs/ui-capture/quickstart-dashboard/">
    Record visits to a sample shop and read them as UI flows, in about 10 minutes.
  </Card>
  <Card title="Install the SDK" href="/docs/ui-capture/install-sdk/">
    Every option for adding the capture SDK to your web app.
  </Card>
</CardGrid>
