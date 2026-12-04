---
id: risk-profile-analysis
title: Risk Profile Analysis
sidebar_label: Risk profile analysis
description: Discover Keploy's Risk Profile Analysis feature, which automatically classifies API test failures as High, Medium, or Low risk, helping you instantly distinguish between breaking changes and minor updates.
tags:
  - risk-analysis
  - change-management
  - breaking-changes
keywords:
  - risk analysis
  - breaking changes
  - High Risk
  - Medium Risk
  - Low Risk
  - Risk Categories
  - Schema Changed
  - Schema Broken
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

When your API changes, some tests fail. Not all failures matter equally: removing a field or changing a type breaks consumers, while a changed header value may not. Keploy gives each failed test a risk level (**HIGH**, **MEDIUM** or **LOW**) and one or more categories, so you can see from the report which failures are breaking changes.

## Risk levels

- **HIGH**: a likely breaking change to the API contract.
  - Triggers: a status code change, a `Content-Type` header change, a field removed from a JSON body, or a field whose type changed (for example, string to number).
- **MEDIUM**: a change that might affect consumers but does not break the contract.
  - Triggers: changed header values (other than `Content-Type`), or changed field values in a JSON body while new fields are also added.
- **LOW**: a backward-compatible change.

When the only change is new fields in the response body, the test **passes** by default. Keploy logs this message instead of failing the test:

```text
Additive response schema change detected. Passing testcase by default because only new response fields were added. Verify downstream consumers are not affected
```

## Failure categories

- `SCHEMA_BROKEN`: a breaking change in the response body (field removed, type changed).
- `SCHEMA_ADDED`: only new fields were added to the response body.
- `SCHEMA_UNCHANGED`: the body schema is the same, but values changed.
- `STATUS_CODE_CHANGED`: the HTTP status code differs from the recorded one.
- `HEADER_CHANGED`: one or more headers differ.

A test can also fail before the responses are compared. These categories say why:

- `APP_CONNECTION_ERROR`: the replay could not connect to the app.
- `APP_TIMEOUT`: the app did not answer in time.
- `DEPENDENCY_MISSING`: a dependency call recorded for the test was not made during the replay.
- `CALL_UNMATCHED`: the app made an outgoing call that no recorded mock answered.
- `INTERNAL_FAILURE`: Keploy could not compare the responses.

## How Keploy assigns risk

1. **Find the failure:** Keploy runs the tests as usual. When a response does not match, it analyzes the difference.
2. **Compare in detail:** Keploy compares the expected and actual responses:
   - **Status code:** any mismatch.
   - **Headers:** with special attention to `Content-Type`.
   - **JSON body:** the structure of both bodies, to find added fields, removed fields and type changes.
3. **Assign risk:** Keploy adds a risk level and one or more categories to the test result.
4. **Report:** the report for each test set, in `keploy/reports/test-run-<n>/<test-set>-report.yaml`, counts the high, medium and low risk failures, and each failed test lists its risk and categories. A count of zero is left out.

Example report:

```yaml
version: api.keploy.io/v1beta1
name: test-set-risk-report
status: FAILED
success: 3
failure: 3
high-risk: 2
medium-risk: 1
ignored: 0
total: 6
tests:
  - name: get-api-pokemon-pikachu-1
    status: FAILED
    # ... other fields
    failure_info:
      risk: HIGH
      category:
        - SCHEMA_BROKEN
  - name: get-api-greet-1
    status: FAILED
    # ... other fields
    failure_info:
      risk: MEDIUM
      category:
        - HEADER_CHANGED
```

To see the failures and their diffs in the terminal, run `keploy report`.

## Risk and keploy normalize

[`keploy normalize`](/docs/running-keploy/cli-commands/#normalize) updates the expected responses of failed tests to the new ones. It updates LOW and MEDIUM risk failures, and skips HIGH risk failures with a message like this:

```text
failed to normalize test case get-api-pokemon-pikachu-1 due to a high-risk failure. please confirm the schema compatibility with all consumers and then run with --allow-high-risk
```

Once you have checked that the change is safe for every consumer, accept HIGH risk failures too:

```bash
keploy normalize --allow-high-risk
```

## Related

- [Keploy CLI commands](/docs/running-keploy/cli-commands/#report): `keploy report` and `keploy normalize`.
- [Configuration file](/docs/running-keploy/configuration-file/#ignore-noisy-fields): ignore fields that change on every run.
