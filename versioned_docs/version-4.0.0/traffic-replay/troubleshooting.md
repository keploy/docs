---
id: troubleshooting
title: Troubleshooting
sidebar_label: Common problems
description: Fixes for the problems people hit most with Keploy Traffic Replay (cluster connection, recording, CI replay, approvals and Keploy branches), plus where to see why a test failed, and debug bundles.
keywords:
  - keploy troubleshooting
  - cloud replay errors
  - k8s-proxy
interface_switch: true
---

Start with the status command for where you are. Both print what is wrong and the next command to run.

```bash
keploy k8s status --app APP   # cluster, recording, auto-replay
keploy cloud status           # a pull request's run, branch and review
```

Replace `APP` with the app as `namespace.deployment`, such as `shop.orders`.

Each problem below has its own entry, so you can link straight to it.

## Cluster and recording

### The cluster never shows as connected

**Cause:** k8s-proxy's heartbeat isn't reaching Keploy.

**Fix:** check `kubectl get pods -n keploy` and k8s-proxy's logs. On Keploy Cloud, the cluster needs outbound HTTPS to `api.keploy.io`. If it has no inbound route, also turn on `keploy.tunnel.enabled=true`.

### `record start` won't start without `--confirm`

**Cause:** this is intended. Starting a recording recreates the deployment's pods once.

**Fix:** run it again with `--confirm` when a restart is acceptable.

### The recording shows no tests

**Cause:** the deployment gets no traffic while the recording runs, [recording filters](/running-keploy/recording-filters/) exclude it, or the app reads and writes through paths eBPF can't see.

**Fix:** send traffic to the deployment during the recording, and check its filters. For paths eBPF can't see, see [Fix "could not record an app's bytes"](/running-keploy/capture-loss/).

### A test fails in auto-replay every time

**Cause:** its response differs on every replay. Common reasons are a call to a dependency that wasn't captured, and a clock-dependent response when time isn't frozen.

**Fix:** time is frozen by default, from the Console and from the CLI alike, so check that **Freeze time** hasn't been switched off for the deployment (see [Time freezing](/traffic-replay/auto-replay/time-freezing/)). For a call that wasn't captured, see [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/).

## CI replay

### `failed to list self-hosted apps … 404`, or "the cluster is most likely SaaS"

**Cause:** `KEPLOY_K8S_PROXY_URL` is set, but the cluster is on Keploy Cloud.

**Fix:** unset it, or set `KEPLOY_K8S_PROXY_AUTH=false`.

### The step waits, then fails at the approval timeout

**Cause:** the tests pass on the pull request's Keploy branch, but nobody has approved it yet.

**Fix:** ask for a review (`keploy cloud review request`), or raise `--approval-timeout`. `keploy cloud status` shows who it's waiting on.

### Approved branches never merge into main

**Cause:** the push-to-main job doesn't run `keploy cloud replay`, runs it with `--no-branch-catchup`, or the branch isn't approved: catch-up merges approved branches only.

**Fix:** run `keploy cloud replay` on every push to main, without `--no-branch-catchup`. A branch approved after its pull request merged is merged by the next push-to-main run. If the step warns that the history is too shallow, check out with full history (`fetch-depth: 0` on GitHub Actions, `GIT_DEPTH: 0` on GitLab).

### The step fails because the branch is behind main

**Cause:** another pull request changed main's tests after this branch started.

**Fix:** run `keploy cloud branch-rebase` on the branch, or pass `--allow-stale-branch` to report it without failing.

### Self-signed certificate errors on a self-hosted k8s-proxy

**Cause:** the CLI doesn't trust the certificate k8s-proxy serves.

**Fix:** set `KEPLOY_TLS_SKIP_VERIFY=true` in the job.

## Find out why a test failed

- **Auto-Replay History**, on the deployment, lists each recording's auto-replays with how many tests passed and failed. Expand a recording to see its runs.
- The app's **Recordings** page shows three counts per release. **Replayable** counts the tests that replay, including those with changing fields that Keploy now ignores. **Bugs** counts the tests where Keploy answered every outgoing call from the mocks but your app's response changed, so review them for a bug. **Unreplayable** counts the tests Keploy couldn't replay. Open a test to see its request, the recorded and replayed responses, and its mocks: every database and service call the request made.
- A failed test explains itself under **Why did this test fail?**, or **Why is this test unreplayable?**: which response fields differed, or why Keploy couldn't replay it.
- The cluster's **Logs** tab shows recording, replay and k8s-proxy logs, for problems with a recording or the cluster rather than one test.

### Reproduce a failure on your machine

<CLI>

```bash
keploy debug failures --app shop.orders --cluster CLUSTER_NAME \
  --test-sets "TEST_SET_ID:TEST_NAME" --out ./keploy-failures
```

Replace `CLUSTER_NAME` with the cluster's name in Keploy, `TEST_SET_ID` with the test set's ID and `TEST_NAME` with the test's name.

This downloads the failing tests, the mocks they matched and the mocks around them. Pass a bare test set ID to download every failing test in it.

</CLI>

<Console>

On a failed test, click **Download Failure Snapshot**, then **Copy debug command**. That copies the `keploy debug failures` command for the test, ready to run. It downloads the failing tests, the mocks they matched and the mocks around them.

</Console>

## Debug bundles

A debug bundle holds what Keploy support needs to look into a failure: a snapshot of the mocks and the app's logs for the failed tests.

- **From an auto-replay.** In **Auto-Replay History**, a run with failed tests offers **Download debug bundle**.
- **From the Recordings page.** A test set with bundles shows a bug icon (**View debug bundles**). A recording's ⋮ menu has **Download debug bundles** when one of its test sets has a bundle. Bundles that belong to no test set are listed under **Debug bundles without a test set**.
- **From a failed test.** Its **Why did this test fail?** panel has a **Debug Bundle** button.
- **On every auto-replay.** When you start a recording, turn on **Debug Bundle** under **Advanced settings** in the **Record config** step to build one each auto-replay interval. On a self-hosted cluster the bundles stay in your cluster; otherwise they're sent to Keploy support.
- **From CI.** `keploy cloud replay` builds no bundle unless you ask for one. `--save-debug-bundle` saves a bundle as a zip in `--debug-bundle-dir` (`~/.keploy/debug-bundles` by default). `--share-debug-bundle` saves it and also sends it to Keploy. `--disable-debug-bundle` collects no debug evidence at all.

To hand a bundle to Keploy, open it and click **Share with Keploy** (you need write access), or send support its bundle ID. A bundle still being built can't be downloaded yet, and old bundles expire and are cleaned up.

## More

- [Common errors](/keploy-explained/common-errors/)
- [Integration testing FAQ](/keploy-explained/integration-testing-faq/)
- Still stuck? Ask on [Slack](https://keploy.io/slack).
