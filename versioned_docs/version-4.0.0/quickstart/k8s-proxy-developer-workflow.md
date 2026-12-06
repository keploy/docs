---
id: k8s-proxy-developer-workflow
title: Developer Workflow with Keploy Proxy
sidebar_label: Developer Workflow
description: Edit Keploy test data on a branch, validate it locally, and gate pull requests with cloud replay and branch-merge in CI.
tags:
  - K8s
  - Developer Workflow
  - CI/CD
  - Branches
keywords:
  - Keploy branches
  - cloud replay
  - branch-merge
  - CI approval gate
  - MCP
  - upload test-set
---

import ProductTier from '@site/src/components/ProductTier';
import useBaseUrl from '@docusaurus/useBaseUrl';

<ProductTier tiers="Free, Teams, Scale, Enterprise" offerings="Self-Hosted, Dedicated" />

This page shows how your team edits recorded test data without overwriting each other's work, and how those edits reach `main` only after review. Keploy follows the git model: every change to a test case or mock lives on a **Keploy branch**, a teammate reviews the diff, and CI replays the branch on each pull request and merges it into `main` when the pull request merges.

You need an app that is already recording. To set that up, see [K8s Record Replay](/docs/quickstart/k8s-proxy/).

## Edit test cases and mocks on a branch

### 1. Create a Keploy branch

Every write (adding a mock, editing a test case, uploading a recording) happens on a branch. Keploy rejects direct writes to `main`. Name the branch after your git branch so reviewers can match the two.

**From the dashboard:** open your app, go to **Branches**, click **Create branch** and enter a name.

<img src={useBaseUrl('/img/k8s-proxy-create-branch.webp')} alt="Create branch dialog in the Keploy dashboard" width="100%" style={{ borderRadius: '5px' }}/>

**From an IDE agent (MCP):** when you drive Keploy from Claude Code, Cursor or Windsurf, the agent calls the `create_branch` MCP tool:

```json
{
  "app_id": "<keploy-app-uuid>",
  "name": "feat/discount-flow"
}
```

It returns `{branch_id, name, status, created}`. If a writable branch with that name exists, Keploy reuses it (`created: false`); otherwise it creates one (`created: true`). Pass the returned `branch_id` to every write tool.

**From a script (REST API):** the MCP tool calls this endpoint, with the same find-or-create behavior:

```bash
curl -X POST "$KEPLOY_API_SERVER/client/v1/apps/<app-id>/branches/ci" \
  -H "Authorization: Bearer $KEPLOY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "feat/discount-flow"}'
```

A name that exists but is not writable (for example, already merged) returns `ErrBranchNameTaken`.

### 2. Edit test cases or mocks

All three ways below write to the same branch overlay, so the dashboard diff shows every change.

**From your IDE (MCP):** the Keploy MCP server exposes tools such as `create_mock`, `update_mock`, `delete_mock`, `link_mock`, `upload_recording` and `delete_recording`. Every write tool needs a `branch_id`; a call without one is rejected, which keeps `main` untouched. Each tool wraps a `/client/v1` REST endpoint, listed at [api.keploy.io/client/v1/docs](https://api.keploy.io/client/v1/docs). To set up the MCP server, run `keploy mcp-install --editor <name>`.

**From the dashboard:** open **Recordings**, pick your branch in the branch selector, and use the **+** menu to add a mock or edit a test case inline.

<img src={useBaseUrl('/img/k8s-proxy-dashboard-edit.webp')} alt="Recordings page with the branch selector and the menu to add or edit mocks and test cases" width="100%" style={{ borderRadius: '5px' }}/>

**From the CLI (whole test sets):** if you recorded a new flow with `keploy record` on your laptop, upload the `keploy/test-set-N/` folder as one bundle (test cases, mocks and their mapping):

```bash
keploy upload test-set \
  --app <namespace>.<deployment> \
  --branch $(git rev-parse --abbrev-ref HEAD) \
  --test-set keploy/test-set-0 \
  --name checkout-happy-path
```

### 3. Validate the branch locally

Before you open a pull request, replay the branch from your machine. `--branch-name` limits the run to your branch overlay:

```bash
keploy cloud replay \
  --app <namespace>.<deployment> \
  --branch-name $(git rev-parse --abbrev-ref HEAD)
```

The command fetches the branch's test sets and mocks, runs each case against your deployed cluster, and prints pass or fail per suite. If a case fails, fix it on the branch (step 2) and run again.

### 4. Open a pull request

Push your code and open the pull request as usual. CI picks up the Keploy branch in the next section.

## Set up CI

The pipeline has two jobs:

- **When a pull request opens or updates:** `keploy cloud replay` replays the pull request's Keploy branch. If the tests pass but the branch is not approved, the job waits for approval.
- **When the pull request merges:** `keploy cloud branch-merge` merges the branch into `main`, so later runs on `main` use the new test data.

The examples use GitHub Actions. The same commands work in GitLab CI, Jenkins or any other runner. To generate the workflow instead of writing it, run `keploy ci setup --product t1 --provider github_actions --write`.

**Credentials:** store a service-account key as the `KEPLOY_API_KEY` secret. Create one under **Settings > Service Accounts** or with `keploy service-account key create`. The CLI refuses the older API key format.

### 1. Replay on pull request

```yaml
# .github/workflows/keploy-replay.yml
name: Keploy Replay
on:
  pull_request:
    types: [opened, synchronize, reopened]

jobs:
  replay:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      - name: Install Keploy
        run: (curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; exit 1') | bash

      - name: Replay against the pull request's Keploy branch
        env:
          KEPLOY_API_KEY: ${{ secrets.KEPLOY_API_KEY }}
        run: |
          keploy cloud replay --app <namespace>.<deployment>
```

What happens on each pull request:

- With no branch flag, Keploy finds or creates the pull request's own Keploy branch. To replay on `main` instead, pass `--no-auto-branch`. To name a branch yourself, pass `--branch-name` or `--create-branch`.
- It replays every test set on the branch against your deployed cluster.
- If the tests pass but the branch is not approved, the job keeps running and the pull request shows as pending. It waits up to `--approval-timeout` (default `30m`) and then fails. Pass `--require-approval` to fail at once instead. A branch you name with a branch flag is gated at once.

When the gate blocks, the CLI prints a dashboard URL for the branch's diff. `keploy cloud status` shows where the pull request stands and what to do next.

### 2. Approve the test-data diff

The reviewer opens the URL from the CI job. The page shows every changed mock and test case: added rows in green, changed rows as an inline diff, deleted rows in red. When the changes look right, the reviewer clicks **Approve**. The branch becomes `approved` and the CI run passes without other changes.

<img src={useBaseUrl('/img/k8s-proxy-branch-diff-approval.webp')} alt="Branch diff page with added, changed and deleted test data and the Approve button" width="100%" style={{ borderRadius: '5px' }}/>

From the terminal, `keploy cloud review list` shows the reviews waiting on you, `keploy cloud review diff` shows a branch's changes, and `keploy cloud review approve` approves it.

If the replay fails, `keploy cloud triage --pr <number> --app <namespace>.<deployment>` explains the failures one group at a time. For failures caused by an intended change, `keploy cloud accept --run <run-id>` deletes those tests on the branch and requests review.

### 3. Merge the branch when the pull request merges

```yaml
# .github/workflows/keploy-branch-merge.yml
name: Keploy Branch Merge
on:
  pull_request:
    types: [closed]

jobs:
  merge:
    if: github.event.pull_request.merged == true
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      - name: Install Keploy
        run: (curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; exit 1') | bash

      - name: Merge the Keploy branch
        env:
          KEPLOY_API_KEY: ${{ secrets.KEPLOY_API_KEY }}
        run: |
          keploy cloud branch-merge --app <namespace>.<deployment>
```

- `--app` takes `namespace.deployment` for k8s-proxy apps (for example `prod.orders`) or an app UUID for other apps.
- `--branch` is detected from CI when you leave it out.
- The command merges after the pull request merges, never before. The `if:` guard skips pull requests closed without merging.
- Org admins can pass `--bypass-review` to merge without the required approval.

## The full loop

1. A developer creates a git branch and a matching Keploy branch.
2. They edit mocks and test cases on that branch from the IDE, the dashboard or a CLI upload.
3. They replay the branch locally with `keploy cloud replay --branch-name` and fix what broke.
4. They push and open a pull request.
5. CI replays the branch and waits for review of the test-data diff.
6. A reviewer approves the diff.
7. When the pull request merges, CI runs `keploy cloud branch-merge` and the test data lands on `main`.

## Related

- [K8s Record Replay](/docs/quickstart/k8s-proxy/): record and replay in Kubernetes.
- [Developer + LLM Workflow with Keploy Proxy](/docs/quickstart/k8s-proxy-llm-workflow/): the same flow driven by a coding agent.
- [Run Keploy in CI](/docs/ci-cd/overview/): what any CI pipeline needs.
