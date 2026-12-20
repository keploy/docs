---
id: run-in-ci
title: Run on every pull request
sidebar_label: Run in CI
pagination_label: Run on every pull request
pagination_prev: traffic-replay/quickstart/kubernetes
description: Add keploy cloud replay to GitHub Actions, GitLab CI or Jenkins so every pull request is checked against your recorded tests, and approved test changes merge with the pull request.
keywords:
  - keploy cloud replay
  - github actions
  - gitlab ci
  - jenkins
  - pull request check
---

One CI step checks every pull request against the app's recorded tests: `keploy cloud replay`. It runs the tests against the image your pipeline just built, with every dependency served from mocks. The runner needs Docker and nothing else: no database, no queue, no staging environment.

This page is for tests recorded from Kubernetes. For tests recorded on your machine with `keploy record`, see [Run Keploy in CI](/ci-cd/overview/). For a test suite you mock with Universal Mocker, see [Run the replay in CI](/universal-mocker/guides/ci/).

<AgentPrompt>

I want every pull request checked against my app's recorded Keploy tests in CI. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: find my CI config (GitHub Actions, GitLab CI or Jenkins), the step that builds the app's image, and any Keploy step already there. Run `keploy --version`, and install the Keploy CLI if it's missing, with the page's install script (`https://keploy.io/install.sh`). Run `keploy k8s apps` and `keploy k8s status --app APP` to find the app and its cluster. If the app has no recorded tests, stop and point me to https://keploy.io/docs/traffic-replay/record-traffic.md.
2. Ask me only what you can't find out yourself, and explain each choice in one line: the cluster's name in Keploy, and whether the cluster is on Keploy Cloud (leave `KEPLOY_K8S_PROXY_URL` unset) or self-hosted (set it to the proxy's ingress URL, and `KEPLOY_TLS_SKIP_VERIFY=true` for a self-signed certificate).
3. Add the step from the page for my CI: build the image, install Keploy, and run `keploy cloud replay --app APP --cluster CLUSTER_NAME --image IMAGE:TAG` with the image the pipeline just built, on pull requests and on pushes to main. On GitHub Actions keep `fetch-depth: 0` and `cancel-in-progress: false`; on GitLab CI set `GIT_DEPTH: 0`; on Jenkins add the `--ci-*` overrides only if it can't detect the pull request.
4. Set up the key, stored as the CI secret `KEPLOY_API_KEY`. On a paid plan with GitHub Actions, run `keploy service-account key create --app APP_ID --role ITG_RUNNER --to-gh-secret KEPLOY_API_KEY` once I agree, and give me the link an org admin must approve. Otherwise, tell me to create a personal API key in the Keploy Console under **Settings → API Keys** and save it as the CI secret myself. Never use an org admin's key, and never ask me to paste a key into this chat.
5. Show me the diff, then commit, push to a branch and open a pull request once I agree.
6. Check it worked: the Keploy job runs on that pull request and passes, or fails with a run ID and a `keploy cloud triage` command in its output and job summary. Show me the result and follow the next command it prints.
7. Tell me what you did and what changed, then offer the next step: what to do when the check fails (https://keploy.io/docs/traffic-replay/review-test-changes.md).

Stop and ask me before you create a key or a secret, change my CI config, commit, push or open a pull request. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## What the step does

| When                                                     | What happens                                                                                                                                                                   |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A pull request's tests all pass                          | The step passes.                                                                                                                                                               |
| A pull request's tests fail                              | Keploy finds or creates the pull request's **Keploy branch** and fails the step. The output and the job summary show the run ID and the next command: `keploy cloud triage`.   |
| The branch has approved changes and the tests pass on it | The step passes.                                                                                                                                                               |
| The branch has changes still waiting for approval        | The step waits, up to `--approval-timeout` (30 minutes by default), and the pull request shows as pending. It passes as soon as a reviewer approves, and fails at the timeout. |
| A push to main                                           | Keploy first merges the approved Keploy branches of the pull requests that push brought into main, so main's tests catch up with main's code. Then it replays main.            |

<CiOutcomesDiagram />

## Add the step to your pipeline

<Tabs groupId="ci" queryString>
<TabItem value="github" label="GitHub Actions" default>

```yaml title=".github/workflows/keploy.yml"
name: keploy

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

concurrency:
  group: keploy-${{ github.ref }}
  cancel-in-progress: false

jobs:
  cloud-replay:
    runs-on: ubuntu-latest
    timeout-minutes: 40
    steps:
      - uses: actions/checkout@v4
        with:
          # The push run reads main's history to find the pull requests it lands.
          fetch-depth: 0

      - name: Build the app image
        run: docker build -t shop/orders:${{ github.sha }} .

      - name: Install Keploy
        run: source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"

      - name: Keploy cloud replay
        env:
          KEPLOY_API_KEY: ${{ secrets.KEPLOY_API_KEY }}
          # Self-hosted clusters only; leave these repository variables unset for Keploy Cloud.
          KEPLOY_K8S_PROXY_URL: ${{ vars.KEPLOY_K8S_PROXY_URL }}
        run: |
          keploy cloud replay \
            --app shop.orders \
            --cluster prod-east \
            --image shop/orders:${{ github.sha }}
```

1. Create a key and add it as the repository secret `KEPLOY_API_KEY`. Use a **service-account key** with the `ITG_RUNNER` role, which is made for `keploy cloud replay` in CI. It needs a paid plan, and an org admin approves it once in the browser:

   ```bash
   keploy service-account key create --app APP_ID --role ITG_RUNNER --to-gh-secret KEPLOY_API_KEY
   ```

   Replace `APP_ID` with your Keploy app's ID.

   On the Playground plan, use a personal API key instead: create it in the Console under **Settings → API Keys**. See [`keploy service-account`](/running-keploy/cli-commands/#service-account).

2. Don't use an org admin's key. An admin key merges branches without review, and the CLI warns about that.
3. Keep `fetch-depth: 0`. The push to main reads the history to find the pull requests it lands. Keploy deepens a shallow clone itself, but full history avoids the extra fetch and the warning when it can't reach far enough.
4. Leave `cancel-in-progress: false`, so a waiting approval isn't cancelled by the next push.

</TabItem>
<TabItem value="gitlab" label="GitLab CI">

```yaml title=".gitlab-ci.yml"
keploy:
  # A Linux runner with the shell executor and Docker installed.
  tags: [linux-docker]
  variables:
    GIT_DEPTH: 0
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
  script:
    - docker build -t shop/orders:$CI_COMMIT_SHA .
    - source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh)"
    - keploy cloud replay --app shop.orders --cluster prod-east --image shop/orders:$CI_COMMIT_SHA
```

Set `KEPLOY_API_KEY` as a masked CI/CD variable (**Settings → CI/CD → Variables**). The runner's shell must be bash for the install line.

</TabItem>
<TabItem value="jenkins" label="Jenkins">

```groovy title="Jenkinsfile"
pipeline {
  agent any
  environment {
    KEPLOY_API_KEY = credentials('keploy-api-key')
  }
  stages {
    stage('Keploy') {
      steps {
        sh 'docker build -t shop/orders:$GIT_COMMIT .'
        sh '''bash -c 'source /dev/stdin <<<"$(curl -fsSL https://keploy.io/install.sh)"
          keploy cloud replay --app shop.orders --cluster prod-east --image shop/orders:$GIT_COMMIT' '''
      }
    }
  }
}
```

Store the key as a **Secret text** credential, and run the job on an agent with Docker. If the pipeline can't detect the pull request on its own, pass it in with the `--ci-*` overrides (`--ci-pr-number`, `--ci-repository`, `--ci-commit-sha`, `--ci-pr-source-branch`, `--ci-pr-target-branch`).

</TabItem>
</Tabs>

## Self-hosted clusters <Enterprise /> {#self-hosted-clusters}

Set `KEPLOY_K8S_PROXY_URL` to the proxy's ingress URL. The CLI then authenticates through the cluster's proxy and never needs to reach Keploy Cloud. If the proxy's certificate is self-signed, also set `KEPLOY_TLS_SKIP_VERIFY=true`.

For a Keploy Cloud cluster, leave `KEPLOY_K8S_PROXY_URL` unset. If it's set, the replay fails and tells you to turn the mode off with `KEPLOY_K8S_PROXY_AUTH=false`.

## Flags you'll reach for

| Flag                  | What it does                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `--image`             | The image to test. Defaults to the image in the deployment's manifest.                                                   |
| `--approval-timeout`  | How long a passing run waits for its branch's approval (default `30m`). `KEPLOY_APPROVAL_TIMEOUT` sets it for every run. |
| `--require-approval`  | Fail at once instead of waiting when the branch isn't approved.                                                          |
| `--no-auto-branch`    | Replay on main only; never create or use a pull request branch.                                                          |
| `--no-branch-catchup` | On a push to main, don't merge the Keploy branches of the pull requests that push brought in.                            |
| `--base-branch`       | The branch pull requests merge into (default `main`).                                                                    |
| `--test-sets`         | Replay only these Test sets.                                                                                             |

Every flag is listed in the [`keploy cloud` reference](/traffic-replay/cli-keploy-cloud/#keploy-cloud-replay).

## Next

When the step fails, see [Review test changes](/traffic-replay/review-test-changes/).
