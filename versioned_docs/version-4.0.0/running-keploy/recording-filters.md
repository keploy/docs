---
id: recording-filters
title: Recording Filters
sidebar_label: Filters
pagination_label: Recording filters
description: Configure filters to control which requests Keploy records
tags:
  - recording filters
keywords:
  - filters
  - recording
  - request filtering
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

This page shows how to set filters when you start a recording on a deployment from the Keploy dashboard. Filters control which requests Keploy records: you can limit recording to some paths, methods, hosts or headers, or exclude traffic you don't need.

Filters are **optional**. If none are configured, Keploy records **all traffic** on the selected pods.

## Where to configure filters

Filters are configured in **Step 2 (Record config)** of the **Start Recording** flow.

![Where to configure filters](https://keploy-devrel.s3.us-west-2.amazonaws.com/landing/where-to-configure.png)

To get there:

1. Go to **Clusters** and open your connected cluster.
2. In the **Deployments** tab, click **Record** on the deployment you want to capture traffic from.
3. Select the pods you want to record, then click **Next**.
4. On the **Record config** screen, click **+ Add filter**.

## Include and Exclude

Each filter runs in one of two modes:

- Exclude: Requests that match this filter **will be dropped and not recorded**.
- Include: Only requests that match this filter **will be recorded**. Everything else is ignored.

:::tip
Use **Exclude** to record most traffic but drop noise such as health checks and probes. Use **Include** to record only a specific subset of traffic.
:::

## Filter fields

Each filter supports the following fields. You can fill **one or more**. Only the fields you populate are evaluated.

- **Path (Regex)**
  Matches the request path using a regular expression.
  Example: `/api/v1/.*` This captures all paths under `/api/v1/`.

- **Host**
  Matches the target host.
  Example: `api.internal`

- **Port**
  Matches the port number.
  Example: `8080`

- **Methods**
  Comma-separated list of HTTP methods.
  Example: `GET`, `POST`

- **Headers**
  Matches a specific request header. Enter the header key and a regex as the value.
  Example: key = `x-record`, value = `true`.

You can add multiple header conditions using **+ Add Header**.

## How filter logic works

All fields within a single filter are combined with AND logic. A request must satisfy every field you have filled in for the filter to match.

For example, if you set Path to `/api/v1/.*` and Methods to `GET`, `POST`, only GET or POST requests to paths under `/api/v1/` will match. A GET to `/health` would not.

:::note
If you add several filters, each one is evaluated on its own. A request matches when it matches any one of them.
:::

## Example: include filter with a regex header

This filter captures only requests where a specific header value matches a regular expression pattern.
The filter is set to Include mode, meaning all other traffic is ignored.

![Include filter with regex header](https://keploy-devrel.s3.us-west-2.amazonaws.com/landing/start-recording.png)

## Example: include filter with an exact header

This example shows an `Include` filter matching on a header key with the exact value `true`. This is the simplest form of header-based filtering. Only requests carrying that header with that value will be recorded.

![Include filter with exact header](https://keploy-devrel.s3.us-west-2.amazonaws.com/landing/start-recording-1.png)

## Client TLS private key

If your services communicate over mutual TLS (mTLS), you can upload the Client TLS Private Key on the same screen before proceeding. Accepted formats are PEM and KEY, with a maximum size of 100KB.

If your services do not use mTLS, leave this section empty and proceed.

## After filters are applied

Once you click Next, Keploy proceeds to Step 3 (Auto replay config) to complete the recording setup. After a recording starts, there is no in-UI view of which specific requests are being captured. Keploy applies your filters in the background and records all matching traffic into test cases automatically.

## Filters for local recordings (keploy.yml)

When you record with the CLI (`keploy record`), set filters in `record.filters` in `keploy.yml` instead. They work differently from the dashboard filters:

- They only **exclude**: a request that matches is not recorded. There is no include mode.
- The fields of one filter are combined with `matchType`, which defaults to `OR`. So a filter with a path and `urlMethods: ["GET"]` skips every GET request, whatever its path. Set `matchType: "AND"` to require every field to match.

See [Skip requests while recording](/docs/running-keploy/configuration-file/#skip-requests-while-recording) for the format.

## Related

- [Custom HTTP mocks](/docs/running-keploy/custom-mocks/): supply mocks for filtered dependencies.
- [Keploy passthrough](/docs/running-keploy/keploy-passthrough/): let selected calls reach the real service.
- [Configuration file](/docs/running-keploy/configuration-file/): set filters for local recordings.
