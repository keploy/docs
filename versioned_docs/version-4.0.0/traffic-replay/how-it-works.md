---
id: how-it-works
title: How Keploy works
sidebar_label: How it works
description: "Where Keploy runs, with Keploy Cloud or self-hosted, and the loop end to end: capture traffic from a Kubernetes environment, keep it as tests with mocks, replay it on every pull request, review intended changes and merge them."
keywords:
  - how keploy works
  - keploy architecture
  - k8s-proxy
  - self-hosted keploy
  - cloud replay
  - keploy branch
  - regression testing
---

Keploy runs as a loop. It captures traffic from an environment, keeps it as tests, and checks every pull request against those tests. When a change is intended, the outdated tests are removed through review. The next recording brings the suite back up to date.

## Where each part runs

Three places take part: your Kubernetes cluster, the place your tests and mocks are kept, and the CI runner that checks your pull requests. With **Keploy Cloud** the data is kept by Keploy. **Self-hosted**, part of the Enterprise plan, keeps it in your own database and object storage.

<Tabs groupId="deployment" queryString>
<TabItem value="saas" label="Keploy Cloud (SaaS)" default>

<Architecture />

1. **Capture.** The Keploy agent records a deployment's traffic and sends it to **k8s-proxy**, which you install once per cluster with Helm.
2. **Store.** k8s-proxy keeps your tests and mocks in sync with Keploy Cloud. By default it only makes outbound HTTPS calls, so you open no inbound port. [Connect a cluster](/traffic-replay/connect-cluster/) covers the network options.
3. **Auto-replay.** k8s-proxy runs auto-replay pods in its own namespace.
4. **Replay in CI.** Your pipeline runs `keploy cloud replay`, which downloads the tests and mocks from Keploy Cloud and reports the result there.

</TabItem>
<TabItem value="self-hosted" label="Self-hosted (Enterprise)">

<Architecture mode="self-hosted" />

1. **Capture.** The Keploy agent records a deployment's traffic and sends it to **k8s-proxy**, which you install once per cluster with Helm.
2. **Store.** k8s-proxy keeps metadata, branches and reviews in a database you run (MongoDB or MySQL), and recordings in your object storage (S3, GCS, Azure or MinIO). Your tests, mocks and reports stay in your network. The proxy sends its configured API server (`keploy.apiServerUrl`, `https://api.keploy.io` by default or your own self-hosted API server) its sign-in and heartbeats (dashed line), always-on usage metering (namespace, deployment, pod and node names, test and mock counts, resource use, recorded endpoint paths `endpointKeys`, and recorder `failureReason` text, sanitized on ingest), app directory metadata, token authorization and review lookups, and a daily bug summary of bug counts and unsalted hash keys of pull requests, which you can turn off with `bugSummary.enabled=false`. See [What is sent to Keploy](/traffic-replay/connect-cluster/what-is-sent-to-keploy/) for the full inventory.
3. **Auto-replay.** k8s-proxy runs auto-replay pods in its own namespace.
4. **Replay in CI.** Your pipeline runs `keploy cloud replay` against the proxy's ingress (`KEPLOY_K8S_PROXY_URL`).

You still use the Keploy Console at app.keploy.io. For a self-hosted cluster, your browser loads the data straight from the proxy's ingress, so the ingress must be reachable from where your team works. There's no tunnel.

</TabItem>
</Tabs>

## Sidecar or DaemonSet

The Keploy agent captures in one of two ways. The diagrams above show where each agent runs; this one shows how each captures. You pick one per cluster when you connect it, on Keploy Cloud and self-hosted alike.

<CaptureFlowDiagram />

|                      | Sidecar mode                                                                                                                                                                                                                                                             | DaemonSet mode                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Where the agent runs | An agent container injected into each recorded app's pod                                                                                                                                                                                                                 | One node agent per node, in the `keploy` namespace                                  |
| How it captures      | From inside the app's pod                                                                                                                                                                                                                                                | With eBPF, from the node                                                            |
| Your app's pods      | Restart when a recording starts, to inject the agent, and again when it stops, to remove it                                                                                                                                                                              | Restart once when a recording starts, so the agent can attach                       |
| Needs                | A root `keploy-agent` container with eBPF capabilities and `hostPath` mounts in each recorded pod, so the app's namespace must allow them. With Low-latency capture (the Console default) it is a privileged container. The injection webhook needs cluster-wide rights. | A privileged pod per node; Linux 5.10+ (6.4+ on arm64). App pods stay unprivileged. |
| Read-only recording  | Not available                                                                                                                                                                                                                                                            | Available, for clusters that refuse a third party write access                      |
| Default              | The Helm chart and the Console's **Connect New Cluster** dialog                                                                                                                                                                                                          | `keploy k8s connect`                                                                |
| Pick it when         | Your nodes can't run the eBPF node agent, or you can't run a DaemonSet                                                                                                                                                                                                   | You can run a privileged node agent                                                 |

Both capture the same traffic and produce the same tests and mocks. See [DaemonSet vs sidecar](/traffic-replay/connect-cluster/capture-mode/) to set or switch it.

## The loop

<Lifecycle steps={[
{title: "Capture", text: "the Keploy agent records a deployment's traffic and sends it to k8s-proxy"},
{title: "Keep as tests", text: "requests become tests; dependency calls become mocks"},
{title: "Auto-replay", text: "Keploy re-runs them in the cluster to drop noise"},
{title: "Check the PR", text: "Keploy replays the tests against the PR build"},
{title: "Review", text: "regressions get fixed; intended changes get approved"},
{title: "Merge", text: "the PR merges, and its test changes merge with it"},
]} />

### 1. Capture traffic from an environment

<span id="app"></span>

Point Keploy at a cluster that already serves traffic, such as staging or production; you don't generate the traffic yourself. Each service Keploy records is an **app**, named `<namespace>.<deployment>` after its deployment, for example `shop.orders`. When you start a recording on it, Keploy captures at the network layer:

- every request the service receives, with the response it sends;
- every call the service makes while it handles that request: SQL and NoSQL databases, Redis, Kafka, gRPC and HTTP APIs.

You don't change the service's code and you don't add an SDK. See [Record traffic](/traffic-replay/record-traffic/).

### 2. Keep it as tests with mocks

<span id="test-case-and-test-set"></span><span id="mock"></span><span id="deduplication"></span>

Each captured request becomes a **test case**: the request and the response the app sent. Test cases are grouped into **test sets**, per recording and per release. The dependency calls made while serving a request become **mocks**, and a mapping records which mocks belong to each test. With deduplication on (the default), Keploy drops requests with the same shape as one it already kept, so the suite stays small.

### 3. Auto-replay drops noise before you see it

<span id="auto-replay"></span><span id="noise"></span>

While a recording runs, and once more when it stops, Keploy **auto-replays** the new tests inside the cluster against the same build. A test that fails against the very build it was recorded from isn't a regression. It's usually **noise**: a timestamp, a random ID or a token that changes on every call. Auto-replay replays each new test in two passes: the first learns the noise and which mocks each test uses, and the second checks the test again with both, on a fresh copy of your app. Each test ends up as:

- **Replayable:** its response matched, apart from the noise Keploy now ignores. It's part of the suite.
- **Unreplayable:** Keploy couldn't replay it, for example because no mock matched a call, or its response changed in a way noise doesn't explain. It's left out of pull-request runs.

Keploy also removes mocks that no test uses. See [How auto-replay works](/traffic-replay/auto-replay/how-it-works/).

### 4. Check every pull request

<span id="replay"></span><span id="keploy-branch"></span><span id="main"></span><span id="time-freezing"></span>

In CI, one replay step (`keploy cloud replay`) downloads the app's tests and mocks and runs them against the pull request's image. Every dependency call is answered from the mocks, so the job needs only the service itself, and the clock is frozen at each test's recording time so dates and expiring tokens come out the same.

- If every test passes, the check passes.
- If tests fail, Keploy creates a **Keploy branch** for the pull request: a copy of the app's test data scoped to that pull request, the way a git branch is a copy of your code. The pull request's changes to tests happen there, and **main**, the test data every pull request is checked against, stays untouched.

See [Run on every pull request](/traffic-replay/run-in-ci/).

### 5. Review what changed

The pull request's author, or their coding agent, triages the failures:

- A **regression** is a bug in the change. Fix the code and push.
- An **intended** change, such as a new response field or a renamed status, means the recorded test is outdated. `keploy cloud accept` deletes those tests on the Keploy branch and, with `--reviewer`, requests review.
- If a test was deleted by mistake, `keploy cloud restore-test` brings it back.

A reviewer reads the branch's diff and approves it, or asks for changes. An approval covers the exact commit the reviewer saw; a new commit asks for review again. While approval is pending, the pull request's check waits. Once the branch is approved, the check passes. See [Review test changes](/traffic-replay/review-test-changes/).

### 6. Merge, and the tests follow

When the pull request merges, the next run on main merges its Keploy branch into main's test data. That means the deletions you reviewed, and nothing else. The next recording captures the new behaviour as fresh tests, so the suite never needs hand edits. See [Keep tests current](/traffic-replay/keep-tests-current/).

:::tip Accepting a change means deleting a test
Accepting never edits a recorded test to make it pass. An intended change removes the outdated test through review, and a recording adds the new one. That way every test in the suite is something your service really did. You can edit a test by hand, but we don't recommend it: see [Review test changes](/traffic-replay/review-test-changes/#accepting-never-edits-a-test).
:::

## Terminal, Console or coding agent

You can run every step of the loop from the terminal. Recording, replaying and reviewing also work from the Keploy Console. Each Keploy command prints a **NEXT** block with the exact command to run next, and the loop's commands can answer in JSON with `--json`, so a coding agent can run the whole loop: fix a regression, or accept a change and request review. See [Use with coding agents](/traffic-replay/coding-agents/).

## Next

<CardGrid>
  <Card title="Quickstart" href="/traffic-replay/quickstart/kubernetes/">Try the loop on your own cluster.</Card>
  <Card title="Connect a cluster" href="/traffic-replay/connect-cluster/">Keploy Cloud or self-hosted (Enterprise), DaemonSet or sidecar.</Card>
</CardGrid>
