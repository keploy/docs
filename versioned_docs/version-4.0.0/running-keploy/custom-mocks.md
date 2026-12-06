---
id: custom-mocks
title: Custom HTTP mocks
sidebar_label: Custom HTTP mocks
description: Write an HTTP mock by hand and add it to a Keploy test set's mocks.yaml, with the format and rules that make it replay.
tags:
  - mocks
  - custom mocks
  - self written mocks
  - mock with test
keywords:
  - mocks
  - custom mocks
  - self written mocks
  - mock with test
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

When you can't run a dependency, or never recorded a call to it, you can write an HTTP mock by hand and add it to a test set's `mocks.yaml`. This page shows the mock format and a minimal mock that replays.

## Mock format

Each mock is one YAML document in `keploy/<test-set>/mocks.yaml`. Separate documents with `---`.

```yaml
---
version: api.keploy.io/v1beta1
kind: Http
name: <mock_name>
spec:
  req:
    method: <HTTP_method>
    proto_major: 1
    proto_minor: 1
    url: <request_url>
    header: <request_headers>
    body: <request_body>
    timestamp: <request_timestamp>
  resp:
    status_code: <response_status_code>
    header: <response_headers>
    body: <response_body>
    timestamp: <response_timestamp>
```

:::warning
Use `req` and `resp`, not `request` and `response`. With `request`/`response`, Keploy finds no matching mock and the test fails with `match stopped at: no_schema_candidates`.
:::

### Fields

- `version`: `api.keploy.io/v1beta1`.
- `kind`: `Http` for HTTP mocks.
- `name`: a name that is unique in the file.
- `req`: the request your app sends.
  - `method`: the HTTP method, such as `GET` or `POST`.
  - `url`: the request URL.
  - `header`: a map of header name to value.
  - `body`: the request body, as a string.
  - `timestamp`: when the request was sent. Keep it inside the time window of the test case that uses the mock.
- `resp`: the response the mock returns.
  - `status_code`: the HTTP status code.
  - `header`: a map of header name to value. Include `Content-Length`.
  - `body`: the response body, as a string.
  - `timestamp`: when the response was received. Keep it inside the test case's time window.

## Rules for a mock that replays

1. **Use a unique `name`.**
2. **Keep the timestamps inside the test case's window.** Set `req.timestamp` and `resp.timestamp` between the request and response timestamps of the test case that uses the mock. Keploy drops a per-test mock whose request timestamp falls outside the test's window.
3. **Set `Content-Length` in the response headers**, matching the body length. Without it, the app can wait for more of the body until `test.apiTimeout` (5 seconds by default) runs out, and the test fails.
4. **Describe the real request.** Make the method, URL, headers and body reflect the request your app sends.

## Example

```yaml
---
version: api.keploy.io/v1beta1
kind: Http
name: mock-n
spec:
  req:
    method: POST
    proto_major: 1
    proto_minor: 1
    url: http://localhost:9966/petclinic/api/owners
    header:
      Accept: application/json, text/plain, */*
      Content-Length: "118"
      Content-Type: application/json
      Host: localhost:9966
    body: '{"id":null,"firstName":"Bugs","lastName":"Bunny","address":"Rabbit Hole","city":"California","telephone":"9911229933"}'
    timestamp: 2024-02-19T13:14:27.885643357Z
  resp:
    status_code: 201
    header:
      Content-Length: "123"
      Content-Type: application/json
      Location: /api/owners/1
    body: '{"firstName":"Jhon","lastName":"Doe","address":"Rabbit Hole","city":"California","telephone":"9911229933","id":1,"pets":[]}'
    timestamp: 2024-02-19T13:14:28.145240844Z
```

## Keep your edit when you're signed in

After a passing run, Keploy uploads the test set's mocks to the mock registry and pins them by hash in the set's `config.yaml`. The next `keploy test` downloads the registry copy again, **over your hand-edited `mocks.yaml`**. To keep an edit:

1. Replay with your local file: `keploy test -c "<command that starts your app>" --useLocalMock`.
2. When it passes, upload the edited mocks with `keploy mock upload`, so the registry copy and the pinned hash match your file.

## How recorded mocks differ

Mocks that `keploy record` writes carry more fields than you need by hand:

- a `spec.metadata` block, with fields such as `type: HTTP_CLIENT` and `destAddr` (the address the call went to);
- `req.timestamp` and `resp.timestamp` set to `0001-01-01T00:00:00Z`, with the real times in `spec.reqTimestampMock` and `spec.resTimestampMock`.

Keploy also writes `keploy/<test-set>/mappings.yaml`, which links each test case to the mocks it used.

## Related

- [Configuration file](/docs/running-keploy/configuration-file/): bypass rules and other keys.
- [Keploy passthrough](/docs/running-keploy/keploy-passthrough/): skip mocking for some ports.
- [Keploy CLI commands](/docs/running-keploy/cli-commands/): record commands that write mock files.
- [Keploy templatize](/docs/running-keploy/keploy-templatize/): templatize values that change between runs.
