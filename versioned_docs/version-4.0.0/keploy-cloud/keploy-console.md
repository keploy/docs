---
id: keploy-console
title: Keploy Console
sidebar_label: Console overview
description: "Use the Keploy Console to visualize test results, debug failing tests, and manage your test suites in your browser."
tags:
  - explanation
  - feature guide
  - keploy console
  - installation
keywords:
  - keploy console
  - installation
  - API key
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Enterprise" offerings="Self-Hosted, Dedicated" />

The Keploy console shows the reports of tests you ran locally in the Keploy web app, and lets you fix the tests from there: mark noisy fields, accept new responses, ignore tests and more. The changes are written to your local test files.

## Before you start

[Install Keploy](/docs/server/install/).

## Run your tests locally

```bash
keploy test -c "APP_COMMAND"
```

Replace `APP_COMMAND` with the command that starts your app.

Keploy prints a summary of the test run with the number of tests that passed and failed.

## Start the Keploy console

1. Start the console:

   ```bash
   keploy console
   ```

   The command keeps running while you use the console. Stop it with Ctrl+C when you are done.

2. Open your application in [Keploy cloud](https://app.keploy.io) and go to the **latest** test report.

   <img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/docs/webp-s3/img/keploy-cloud/test-reports.webp" alt="Test reports in Keploy cloud" width="2326" height="856" />

3. Select the latest test report to make edits.

## Edit tests from a report

From the latest test report you can:

- Mark noisy fields
- Update expected test results
- Ignore tests
- Re-record the test suite
- Delete the test report

<img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/docs/webp-s3/img/keploy-cloud/test-operations.webp" alt="Keploy test menu dialog" width="2496" height="1048" />

:::note
You can make changes only from the latest test report.
:::

### Add or remove noisy fields

Keploy ignores noisy fields when it compares responses. For example, the `Date` and `Content-Length` headers can change with each request, so you can mark them as noisy.

<img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/docs/webp-s3/img/keploy-cloud/noise.webp" alt="Mark a field as noise" width="1102" height="496" />

The new noisy fields appear under the `noise` field of the test case file on your machine.

<img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/docs/webp-s3/img/keploy-cloud/denoise.webp" alt="Remove a noisy field" width="1098" height="432" />

### Normalize a test report or test case

If the new response is the correct one, normalize the test report or a single test case. This updates the expected result of the test case on your machine.

## Related

- [Install Keploy](/docs/server/install/): needed before you start the console.
- [Keploy cloud application settings](/docs/keploy-cloud/application-settings/): add an application.
- [Review test changes](/docs/traffic-replay/review-test-changes/): sort out failing tests recorded from a Kubernetes cluster.
- [Time freezing](/docs/keploy-cloud/time-freezing/): stabilize time-sensitive test results.

## Get help

Ask in the [Keploy Slack community](https://keploy.io/slack) or email [support@keploy.io](mailto:support@keploy.io).
