---
id: plans-and-billing
title: Plans, billing, and usage limits
sidebar_label: Plans and billing
description: Complete reference for Keploy plans (Playground (Free), Pro, Scale, Enterprise, and Pro Trial), monthly workspace allowances across Unit & Mock Testing (Universal Mocker), Kubernetes Integration Testing, and UI Testing (beta), 6-dimension metered overage rates, UI Testing spend caps, capture sampling, and grandfathering.
tags:
  - billing
  - plans
  - pricing
  - limits
  - spend-cap
keywords:
  - keploy pricing
  - keploy plans
  - metered overage
  - monthly spend cap
  - capture sampling rate
  - grandfathered plans
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Pro, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

One Keploy workspace plan covers all three products: **Unit & Mock Testing (Universal Mocker)**, **Kubernetes Integration Testing**, and **UI Testing (beta)**. Keploy's open-source core (Apache 2.0) is completely free to self-host. Self-serve cloud plans are billed monthly only (there is no self-serve annual billing toggle); annual invoicing, Scale workspaces, and custom Enterprise contracts are available via Contact Sales.

## Plans overview {#plans-overview}

| Plan                  | Price                         | Seats & pooling                                                                    | Purchase flow                           | Default monthly UI Testing spend cap |
| --------------------- | ----------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------ |
| **Playground (Free)** | `$0`                          | 1 seat                                                                             | Self-serve sign-up (no credit card)     | Hard-capped (`$0` overage)           |
| **Pro**               | `$24/seat/mo`                 | Workspace-pooled across all active seats                                           | Monthly self-serve Stripe Checkout      | `$100/mo` (admin-configurable)       |
| **Scale**             | `$624/workspace/mo`           | 15 seats included (`25x` Pro base) + `+1x` Pro per extra seat at `+$24/extra seat/mo` | Contact Sales only (no self-serve)      | `$500/mo` (admin-configurable)       |
| **Enterprise**        | Custom                        | Custom                                                                             | Contact Sales (PO / invoicing / custom) | Unmetered across all 3 products      |
| **Pro Trial**         | `$0` (time-limited evaluation) | 1 seat (matches 1 Pro seat across all 6 dimensions)                                | Trial access (no credit card)           | Pauses cleanly at limit; never billed |

- **Monthly billing only:** Self-serve Pro is billed monthly per active seat via Stripe Checkout at `$24/seat/mo`. Adding or removing seats updates your workspace-pooled allowances automatically.
- **Scale is Contact Sales only:** Scale workspaces (`$624/workspace/mo`, 15 seats included, `+$24/extra seat/mo`) are provisioned through Sales rather than self-serve checkout.
- **Pro Trial:** Matches 1 Pro seat across every product dimension (`1,000` UM tests kept, `2,000` UM CI replays, `25,000` K8s credits, `5,000` UI sessions, `250` active flow clusters, `2,000` UI CI runs). A Pro Trial pauses cleanly at its limit, is never billed, and reverts to Playground (Free) when the trial ends.

## Monthly allowances by product {#monthly-allowances}

| Product & dimension                                                    | Playground (Free) (1 seat)                                                                  | Pro (per seat, workspace-pooled) | Scale (`25x` Pro base, 15 seats included) | Scale extra seat (`+$24/extra seat/mo`) | Enterprise |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------- | --------------------------------------- | ---------- |
| **Unit & Mock Testing (Universal Mocker)** — Tests kept in Cloud       | `100` tests                                                                                 | `1,000` tests                    | `25,000` tests                            | `+1,000` tests                          | Unmetered  |
| **Unit & Mock Testing (Universal Mocker)** — CI replays / mo           | `200` CI replays/mo (cloud report upload cap; local `--local` & CI replays never stop)      | `2,000` CI replays/mo            | `50,000` CI replays/mo                    | `+2,000` CI replays/mo                  | Unmetered  |
| **Kubernetes Integration Testing** — K8s credits / mo                  | `10,000` K8s credits/mo (tests run + mocks used, hard stop)                                 | `25,000` K8s credits/mo          | `625,000` K8s credits/mo                  | `+25,000` K8s credits/mo                | Unmetered  |
| **UI Testing (beta)** — Recorded sessions / mo                         | `500` UI sessions/mo                                                                        | `5,000` UI sessions/mo           | `125,000` UI sessions/mo                  | `+5,000` UI sessions/mo                 | Unmetered  |
| **UI Testing (beta)** — Active flow clusters                           | `25` active flow clusters                                                                   | `250` active flow clusters       | `6,250` active flow clusters              | `+250` active flow clusters             | Unmetered  |
| **UI Testing (beta)** — CI browser flow runs / mo                      | `200` UI CI runs/mo                                                                         | `2,000` UI CI runs/mo            | `50,000` UI CI runs/mo                    | `+2,000` UI CI runs/mo                  | Unmetered  |

*Note: **Tests kept in Cloud** and **Active flow clusters** are stock quantities — stored tests and active flow clusters stay until deleted, and any count above your included allowance is billed monthly.*

### Free plan CI replay guarantee {#free-ci-replay-guarantee}

On the Playground (Free) plan, the `200` Unit & Mock CI replays/mo figure is strictly a **cloud report upload cap**. Local `--local` runs and CI test replays never stop or fail because of this cap.

## Metered overage rates (Pro & Scale) {#metered-overage-rates}

On active **Pro** and **Scale** workspaces, usage above your included monthly allowance continues without hard-stopping and is billed monthly across six metered dimensions. Playground (Free) and Pro Trial workspaces never incur overage charges.

| Product                                | Metered dimension       | Overage rate                           |
| -------------------------------------- | ----------------------- | -------------------------------------- |
| Unit & Mock Testing (Universal Mocker) | Tests kept in Cloud     | `$1.50 / 100 extra tests/mo`           |
| Unit & Mock Testing (Universal Mocker) | CI replays              | `$0.01 / extra CI replay`              |
| Kubernetes Integration Testing         | Record & replay credits | `$10 / 10,000 extra credits`           |
| UI Testing (beta)                      | Recorded sessions       | `$0.25 / 100 extra sessions`           |
| UI Testing (beta)                      | Active flow clusters    | `$0.05 / extra active flow cluster/mo` |
| UI Testing (beta)                      | CI browser flow runs    | `$0.01 / extra CI run`                 |

## Monthly UI Testing spend caps {#spend-caps}

To prevent unexpected bills from sudden browser capture traffic or UI CI spikes, every metered workspace carries an automatic monthly **UI Testing overage spend cap** (Unit & Mock Testing and Kubernetes Integration Testing overages are metered without a spend cap):

- **Default UI Testing spend caps:** `$100/mo` on **Pro** and `$500/mo` on **Scale**.
- **Admin-configurable:** Workspace admins can adjust the monthly UI Testing spend cap at any time in **Settings -> Billing** (`https://app.keploy.io/settings/api-testing/billing`). Spend totals and cap controls are visible only to workspace admins.
- **Setting spend cap to `$0` blocks UI Testing overage:** A spend cap of `$0` means `$0.00` UI Testing overage allowed — Cloud UI Testing usage stops cleanly at your included monthly allowance rather than accruing UI Testing overage charges. Unit & Mock Testing and Kubernetes Integration Testing overages are uncapped.
- **Disabling the spend cap allows unlimited UI Testing overage:** To remove the cap completely, a workspace admin must explicitly enable **Disable UI Testing spend cap** and confirm the warning dialog. Once disabled, metered UI Testing overage accrues without an automatic monthly ceiling until re-enabled.

## UI capture sampling rate {#capture-sampling-rate}

Workspace admins can configure a server-side **capture sampling rate** in `(0, 100%]` (strictly greater than `0%`, up to `100%`) in **Settings -> Billing**.

- Use capture sampling to sample staging or QA UI capture traffic cleanly and keep recorded session volume within your workspace budget.
- Sessions skipped by the workspace capture sample rate receive `200 OK` from the ingest endpoint so your web application and `@keploy/capture-sdk` never log errors or retry.
- You can combine workspace-level sampling with the browser SDK's client-side `sampleRate` option described in [Sessions and sampling](../ui-capture/sessions-and-sampling.md#sampling).

## Grandfathered paid plans {#grandfathered-plans}

Existing paid customers remain on their grandfathered pricing and contract terms automatically. Grandfathered workspaces receive the updated higher included monthly allowances and stop cleanly at included caps for products without metered items on their legacy contract rather than accruing surprise overage. Contact support if you would like to transition to metered overage billing.

## Related

- [Keploy Pricing](https://keploy.io/pricing)
- [UI capture limits and sizes](../ui-capture/limits.md)
- [UI capture sessions and sampling](../ui-capture/sessions-and-sampling.md)
- [Kubernetes Developer Guide](../developer/overview.md)
- [Run Universal Mocker replay in CI](../universal-mocker/guides/ci.md)
