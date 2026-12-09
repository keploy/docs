---
id: cli-keploy-k8s
title: keploy k8s
sidebar_label: "CLI: keploy k8s"
description: "Reference for keploy k8s: sign in, connect a Kubernetes cluster, list deployments, start, watch and stop recordings, retry an auto-replay, and manage worker mocks and worker-mock rules."
keywords:
  - keploy k8s
  - cli reference
  - kubernetes
---

`keploy k8s` connects a Kubernetes cluster to Keploy and records its services. Every command prints a NEXT block with the next step.

**Flags on every `keploy k8s` command:**

| Flag        | Type     | Default                                                      | Description                             |
| ----------- | -------- | ------------------------------------------------------------ | --------------------------------------- |
| `--context` | `string` | The current context for reads; `connect` asks when not given | Kube context to use                     |
| `--json`    | `bool`   | `false`                                                      | Print the NEXT block as one JSON object |

## `keploy k8s setup`

Set up Keploy on a cluster and record a service: the one command to hand a coding agent

```text
keploy k8s setup [flags]
```

| Flag    | Type     | Default | Description                                          |
| ------- | -------- | ------- | ---------------------------------------------------- |
| `--app` | `string` | -       | Service as namespace.deployment, when already chosen |

## `keploy k8s login`

Sign in from any device with a page and a code (then run with --finish)

```text
keploy k8s login [flags]
```

| Flag       | Type   | Default | Description                                                                                                                                             |
| ---------- | ------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--finish` | `bool` | `false` | Collect the session for the sign-in started by 'keploy k8s login': waits up to 70 seconds for the approval, and can be run again until the code expires |
| `--new`    | `bool` | `false` | Discard the sign-in code still waiting here and start a new one (without it, 'keploy k8s login' shows the waiting code again)                           |

## `keploy k8s connect`

Install Keploy's k8s-proxy into a cluster and verify it is connected

```text
keploy k8s connect [flags]
```

| Flag                 | Type       | Default                       | Description                                                                                                                        |
| -------------------- | ---------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `--allow-production` | `bool`     | `false`                       | Confirm installing into a context whose name looks like production                                                                 |
| `--confirm`          | `bool`     | `false`                       | Confirm switching an installed cluster's capture mode with --mode                                                                  |
| `--local`            | `bool`     | `false`                       | Use a local kind cluster; tells you what to install or create first                                                                |
| `--mode`             | `string`   | For a new install             | Capture mode: daemonset or sidecar, for clusters that refuse the privileged node agent; on an installed proxy it switches the mode |
| `--name`             | `string`   | Derived from the kube context | Cluster name in Keploy                                                                                                             |
| `--namespace`        | `string`   | -                             | Install into this one namespace you manage (no cluster-wide rights needed); Keploy then records only its services                  |
| `--rotate-key`       | `bool`     | `false`                       | Issue a new access key for the installed proxy and restart it with the key                                                         |
| `--timeout`          | `duration` | `5m0s`                        | How long to wait for the install and the first heartbeat                                                                           |

## `keploy k8s status`

Show where this cluster and service are in the Keploy loop, and the next step

```text
keploy k8s status [flags]
```

| Flag    | Type     | Default | Description                     |
| ------- | -------- | ------- | ------------------------------- |
| `--app` | `string` | -       | Service as namespace.deployment |

## `keploy k8s values`

Show the k8s-proxy settings you can change, and the exact commands that change and undo them

```text
keploy k8s values [flags]
```

## `keploy k8s apps`

List the deployments Keploy can record

```text
keploy k8s apps [flags]
```

| Flag                | Type     | Default | Description              |
| ------------------- | -------- | ------- | ------------------------ |
| `-n`, `--namespace` | `string` | -       | Only list this namespace |

## `keploy k8s record`

Record a service's live traffic as Keploy tests.

```text
keploy k8s record COMMAND --app APP [flags]
```

Every `record` subcommand takes these flags:

| Flag    | Type     | Default  | Description                     |
| ------- | -------- | -------- | ------------------------------- |
| `--app` | `string` | Required | Service as namespace.deployment |

### `keploy k8s record start`

Start recording (recreates the deployment's pods once)

```text
keploy k8s record start --app APP [flags]
```

| Flag            | Type      | Default | Description                                                                                                                                                                                                                                      |
| --------------- | --------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--confirm`     | `bool`    | `false` | Confirm recreating the deployment's pods                                                                                                                                                                                                         |
| `--container`   | `strings` | -       | App container to record, for a deployment with several (repeatable)                                                                                                                                                                              |
| `--low-latency` | `bool`    | `false` | Record with [low-latency capture](/traffic-replay/record-traffic/record-config/#low-latency-capture) (or without it, with `--low-latency=false`), and save the choice with the deployment's record settings. Left out, the saved setting is used |

### `keploy k8s record status`

Show what the running recording has captured

```text
keploy k8s record status --app APP [flags]
```

### `keploy k8s record stop`

Stop recording; Keploy then auto-replays the captured tests

```text
keploy k8s record stop --app APP [flags]
```

## `keploy k8s autoreplay`

Re-judge a service's latest recording.

```text
keploy k8s autoreplay COMMAND [flags]
```

### `keploy k8s autoreplay retry`

Retry the latest recording's auto-replay. Org admins only. See [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/#after-you-fix-the-cause).

```text
keploy k8s autoreplay retry --app APP [flags]
```

| Flag         | Type          | Default  | Description                                                                          |
| ------------ | ------------- | -------- | ------------------------------------------------------------------------------------ |
| `--app`      | `string`      | Required | Service as `namespace.deployment`                                                    |
| `--cluster`  | `string`      | -        | Keploy cluster name, when this machine has no kube context for it                    |
| `--test-set` | `stringArray` | -        | A test set of the recording to retry (repeat for more). Every set when none is given |

```bash
keploy k8s autoreplay retry --app default.orders
keploy k8s autoreplay retry --app default.orders --test-set test-set-3 --test-set test-set-4
```

## `keploy k8s worker-mocks`

Find and mark the mocks of calls each app worker makes once, such as fetching a JWKS at startup, so every test is served them. See [Worker-mock rules](/traffic-replay/record-traffic/worker-mock-rules/).

```text
keploy k8s worker-mocks COMMAND --app APP [flags]
```

Every `worker-mocks` subcommand takes these flags:

| Flag        | Type     | Default  | Description                                                       |
| ----------- | -------- | -------- | ----------------------------------------------------------------- |
| `--app`     | `string` | Required | Service as namespace.deployment                                   |
| `--cluster` | `string` | -        | Keploy cluster name, when this machine has no kube context for it |

### `keploy k8s worker-mocks candidates`

List the calls a test set's failed tests made that no mock answered, with the set's recordings of each.

```text
keploy k8s worker-mocks candidates --app APP --test-set TEST_SET [flags]
```

| Flag         | Type     | Default  | Description                                                              |
| ------------ | -------- | -------- | ------------------------------------------------------------------------ |
| `--test-set` | `string` | Required | The recorded test set whose auto-replay failed                           |
| `--test`     | `string` | -        | Only this failed test's calls (a test case name, such as `get-orders-7`) |
| `--branch`   | `string` | -        | Read the set as this Keploy branch has it (by name)                      |

### `keploy k8s worker-mocks mocks`

List a test set's recorded mocks, with search.

```text
keploy k8s worker-mocks mocks --app APP --test-set TEST_SET [flags]
```

| Flag         | Type     | Default  | Description                                                                                                 |
| ------------ | -------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| `--test-set` | `string` | Required | The recorded test set                                                                                       |
| `--search`   | `string` | -        | Only mocks holding every one of these words (any case) in their name, kind, test or recorded text           |
| `--kind`     | `string` | -        | Only mocks of this kind (any case), such as `MySQL`, `Http` or `Redis`                                      |
| `--status`   | `string` | -        | Only mocks in this state: `worker` (marked already), `startup` (served at the replay's start) or `unmarked` |
| `--in`       | `string` | -        | Only mocks that are part of a test (`test`) or of none (`none`)                                             |
| `--after`    | `int`    | -        | Start at this mock (the `--after` value a page's More line names)                                           |
| `--branch`   | `string` | -        | Read the set as this Keploy branch has it (by name)                                                         |

### `keploy k8s worker-mocks add`

Mark mocks of a test set as worker mocks, on main or on a branch.

```text
keploy k8s worker-mocks add --app APP --test-set TEST_SET [flags]
```

| Flag         | Type          | Default  | Description                                                                                              |
| ------------ | ------------- | -------- | -------------------------------------------------------------------------------------------------------- |
| `--test-set` | `string`      | Required | The recorded test set to mark                                                                            |
| `--mock`     | `stringArray` | -        | A recorded mock of the set to mark, such as `mock-12` (repeatable)                                       |
| `--branch`   | `string`      | -        | Write on this Keploy branch (by name; created when missing). It's reviewed, and reaches main when merged |
| `--main`     | `bool`        | `false`  | Write on main (org admins only): every replay of the set serves it at once                               |

### `keploy k8s worker-mocks remove`

Take back the worker-mock marks of mocks of a test set, on main or on a branch.

```text
keploy k8s worker-mocks remove --app APP --test-set TEST_SET [flags]
```

| Flag         | Type          | Default  | Description                                                                                              |
| ------------ | ------------- | -------- | -------------------------------------------------------------------------------------------------------- |
| `--test-set` | `string`      | Required | The recorded test set to take the marks back from                                                        |
| `--mock`     | `stringArray` | -        | A worker mock of the set to take back; repeatable                                                        |
| `--branch`   | `string`      | -        | Write on this Keploy branch (by name; add creates it when missing): reviewed, and on main once it merges |
| `--main`     | `bool`        | `false`  | Write on main (an org admin's): every replay of the set serves it at once                                |

```bash
keploy k8s worker-mocks candidates --app default.orders --test-set test-set-3
keploy k8s worker-mocks mocks --app default.orders --test-set test-set-3 --search 'SHOW FULL FIELDS'
keploy k8s worker-mocks add --app default.orders --test-set test-set-3 --mock mock-12 --branch fix/jwks
keploy k8s worker-mocks remove --app default.orders --test-set test-set-3 --mock mock-12 --main
```

## `keploy k8s rules`

List, add and remove a service's worker-mock rules. A rule is a recording setting: later recordings mark the matching call as a worker mock by themselves.

```text
keploy k8s rules COMMAND --app APP [flags]
```

Every `rules` subcommand takes these flags:

| Flag        | Type     | Default  | Description                                                       |
| ----------- | -------- | -------- | ----------------------------------------------------------------- |
| `--app`     | `string` | Required | Service as namespace.deployment                                   |
| `--cluster` | `string` | -        | Keploy cluster name, when this machine has no kube context for it |

### `keploy k8s rules list`

List the service's worker-mock rules.

```text
keploy k8s rules list --app APP [flags]
```

### `keploy k8s rules add`

Save a worker-mock rule. Org admins only.

```text
keploy k8s rules add --app APP [flags]
```

| Flag         | Type          | Default | Description                                                                                                                                           |
| ------------ | ------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--mock`     | `stringArray` | -       | A recorded mock whose call the rule names, such as `mock-12`                                                                                          |
| `--test-set` | `string`      | -       | The recorded test set the mock is in, with `--mock`                                                                                                   |
| `--kind`     | `string`      | -       | A written rule's mock kind (`Http`, `MySQL`, `PostgresV3`, `Redis` and so on), instead of `--mock`                                                    |
| `--match`    | `stringArray` | -       | A written rule's match, as `key=value`. Keys: `method`, `host`, `path`, `pathRegex`, `query`, `command`, `key`, `destination`, `response`. Repeatable |
| `--note`     | `string`      | -       | Why the call is a worker call, kept with the rule                                                                                                     |

### `keploy k8s rules remove`

Remove a worker-mock rule. Marks already made stay. Org admins only.

```text
keploy k8s rules remove --app APP --id RULE_ID [flags]
```

| Flag   | Type     | Default  | Description                       |
| ------ | -------- | -------- | --------------------------------- |
| `--id` | `string` | Required | The rule's id, as `list` shows it |

```bash
keploy k8s rules list --app default.orders
keploy k8s rules add --app default.orders --test-set test-set-3 --mock mock-12
keploy k8s rules add --app default.orders --kind MySQL --match 'query=^SHOW FULL FIELDS FROM '
keploy k8s rules remove --app default.orders --id r-1a2b3c
```
