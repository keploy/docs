---
id: run-a-replay
title: Run a replay
description: "Replay an app's recorded tests on demand: the Run Replay dialog in the Keploy Console, its settings, and keploy cloud replay from the CLI."
keywords:
  - run replay
  - keploy cloud replay
  - strict mock noise
  - manual replay
interface_switch: true
---

Auto-replay runs on its own while you record. A **manual replay** is one you start yourself: to check a new build, to re-run after changing a setting, or to see a failure again.

<CLI>

## From the CLI

```bash
keploy cloud replay --app shop.orders --cluster kind-keploy
```

It downloads the app's tests and mocks and replays them **on the machine you run it on**, so that machine needs Docker. It prints what passed and failed. Add `--image <image>:<tag>` to test a build other than the one deployed. To run the replay inside the cluster instead, add `--trigger --namespace <namespace>`: your machine then needs no Docker. See [Replay against a build](/traffic-replay/quickstart/kubernetes/#replay-the-tests-against-a-build) and the [`keploy cloud` reference](/traffic-replay/cli-keploy-cloud/).

</CLI>

<Console>

## From the Console

On the cluster's **Deployments** tab, click **Replay** next to the deployment. **Run Replay** has two steps.

### 1. Select tests

The app's replayable test sets, grouped by release and recording. Tick the ones to run, or tick nothing to run them all.

### 2. Configure

Leave a field blank to use its default.

| Setting                     | Default                | What it does                                                                                                         |
| --------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **API timeout (seconds)**   | 10                     | How long the replay waits for the app to answer each test. The empty field hints at 30, but a blank field uses 10    |
| **Initial delay (seconds)** | 10                     | How long it waits before the first test, for the app to start. The field shows 0, and 0 means 10 seconds             |
| **Mongo password**          | Blank                  | If your app logs in to MongoDB with a password, enter it so the replay can answer that login from the mocks          |
| **Debug Logs**              | Off                    | Runs the agent with `--debug` for this replay                                                                        |
| **Strict mock noise**       | Off                    | Fails the replay on request-body fields that drift and aren't already learned noise                                  |
| **Freeze time**             | As the switch shows    | Sets the app's clock to when each test was recorded. See [Time freezing](/traffic-replay/auto-replay/time-freezing/) |
| **Replay image (optional)** | The deployment's image | The image for the replay pod only, to test a different build                                                         |
| **Environment variables**   | None                   | Overrides the app's environment for this replay                                                                      |

Under **Advanced options**:

- **Noise.** The same fields as in auto-replay: global, per test set and per endpoint. See [Noise fields](/traffic-replay/auto-replay/noise/).
- **Async egress lanes.** The recording's own lanes are replayed automatically. Add lanes here only to override them for this run, or for a recording made before the lanes were declared. See [Async egress lanes](/traffic-replay/record-traffic/async-egress-lanes/).

Click **Start Replay**.

</Console>

## How it differs from auto-replay

|                         | Auto-replay                                     | A manual replay                                                                                                               |
| ----------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Starts                  | By itself, while and after you record           | When you start it                                                                                                             |
| Runs where              | In the cluster, in a replay pod                 | From the Console, or the CLI with `--trigger`: in the cluster. From the CLI without `--trigger`: on your machine, with Docker |
| Runs against            | The build that was recorded                     | The deployment's image, or the image you give                                                                                 |
| Drifting request fields | **Mock noise detection** learns them            | **Strict mock noise** fails on them                                                                                           |
| Settings                | The **Auto replay** step of **Start Recording** | The **Run Replay** dialog, or CLI flags                                                                                       |

## Next

- [Run on every pull request](/traffic-replay/run-in-ci/): the same replay, in CI.
- [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/): when a test can't be replayed at all.
