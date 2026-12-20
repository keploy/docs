---
id: worker-mock-rules
title: Worker-mock rules
description: "Worker-mock rules mark calls your app makes once per worker process, such as fetching a JWKS at startup, so every test is served that mock at replay."
keywords:
  - worker mocks
  - keploy k8s rules
  - jwks
  - startup calls
---

Some calls happen **once in each worker process**, not once per request: fetching a JWKS, or reading a schema at startup. The call isn't tied to any one request, so its mock isn't recorded with every test.

## Why it matters

At replay, a test that needs that call can find no mock for it. See [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/).

A **worker-mock rule** fixes that. Each later recording marks one mock of every call the rule matches, so **every test is served it**.

A rule doesn't mark mocks recorded before it. Mark those in the test set's **Worker mocks**.

## Add a rule

In the Console: in **Start Recording**, step **Record config**, open **Advanced settings**. Add the rule under **Worker-mock rules**.

From the CLI:

```bash
keploy k8s rules list --app shop.orders
keploy k8s rules add --app shop.orders --kind MySQL --match 'query=^SHOW FULL FIELDS FROM '
keploy k8s worker-mocks candidates --app shop.orders --test-set test-set-3
```

`keploy k8s rules add` and `remove` need an org admin.

## Related

- [Async egress lanes](/traffic-replay/record-traffic/async-egress-lanes/): for calls your app makes on its own schedule.
