---
id: wire-ci
title: Replay in CI and invite your team
sidebar_label: Wire CI
description: "Wire CI from the Keploy VS Code extension: the GitHub Actions workflow it writes for Go and Node projects, the KEPLOY_API_KEY secret, the recipe for every other project and CI, and inviting teammates."
keywords:
  - keploy wire ci
  - github actions keploy
  - KEPLOY_API_KEY
  - MOCK_READER
---

**Wire CI** makes every pull request replay your tests on the recordings `keploy.lock` pins, with no dependency running.

## Wire it

Select **Run these on every push** on the **First green replay** card, expand **Setup steps** and select **CI replays keploy.lock**, or run **Keploy: Wire CI** from the Command Palette. What happens depends on your project.

- **Opened a subfolder?** The extension finds the repository's own CI config, such as Woodpecker, GitLab CI, CircleCI, Jenkins, Azure Pipelines or Bitbucket. So **Wire CI** doesn't add a duplicate GitHub Actions workflow.
- **Docker or Podman test command?** Wire CI refuses it in this version of the extension. Set `mock.command` to the command that runs your tests on the host. See [Where your tests can run](/universal-mocker/vscode/set-up-with-agent/#where-your-tests-can-run).

### Go or Node on GitHub Actions

The extension writes `.github/workflows/keploy.yml`. It never writes over a file that is already there. On every pull request and every push to main, the workflow:

1. Sets up your toolchain and installs your dependencies, because the replay lets no download out:
   - **Go:** `actions/setup-go` with your `go.mod`'s Go version, then `go mod download`.
   - **Node:** `actions/setup-node`, then an install from your lockfile (`npm ci`, or pnpm's or Yarn's frozen install).
2. Runs `keploy mock replay --lock keploy.lock --on-miss fail` with `KEPLOY_PROVEN=1`.
3. Comments on the pull request what its `keploy.lock` changes.

For a project in a folder below the repository's root, such as `tests/e2e`, the workflow's steps run in that folder.

### Any other project or CI

For Python, Java or another toolchain, and for GitLab CI, Jenkins, Bitbucket, CircleCI, Azure and the rest, the extension writes no workflow. Its notification offers Keploy's CI recipe, the one `keploy mock ci` prints for the project:

- **Hand CI setup to** your coding agent gives the agent the task: the detected CI, your test command and the recipe.
- **Show me the steps** opens the same recipe, with a **Copy the steps** button.

The recipe: install Keploy pinned to your version, add the `KEPLOY_API_KEY` secret, install the project's dependencies, and run `KEPLOY_PROVEN=1 KEPLOY_INVOKER=ci keploy mock replay --lock keploy.lock --on-miss fail` in the project's folder. [Other CI systems](/universal-mocker/guides/ci/#other-ci-systems) shows it for GitLab CI and Jenkins.

## Add the CI key

The workflow needs one repository secret, `KEPLOY_API_KEY`: a key with only **MOCK_READER** on your app. Make it in the project's folder:

```bash
keploy service-account key create --role MOCK_READER --to-gh-secret KEPLOY_API_KEY
```

Keploy asks you to sign in again in the browser, stores the key as the repository's secret through `gh`, and never prints it. Only an admin of the app's company can approve the key: if you aren't one, ask an admin to run the command. The notification's **Copy the key command** button copies it.

**Copy the key command** needs Keploy CLI 3.9.13 or later; with an older or unreadable CLI the notification offers **Clear pin and update** or **Update CLI** beside **Open the CI key page**. See [Make a CI key](/universal-mocker/guides/ci/#step-1-make-a-ci-key).

With a Keploy that has no `service-account` command, an admin makes the key at [Settings > Service accounts](https://app.keploy.io/settings/service-accounts) (the notification's **Open the CI key page** button), and you store it:

```bash
gh secret set KEPLOY_API_KEY
```

## Commit and push

Commit the workflow with `keploy.yml` and `keploy.lock`, and push. The checklist's **CI replays keploy.lock** row is done once a CI config, at the repository's root or in the project's folder, runs `keploy mock replay`.

- **A step without `--on-miss fail` counts too**, because failing on an unrecorded call is the CLI's default.
- **A step doesn't count** if `--on-miss`, or `mock.onMiss` in `keploy.yml`, sets another mode.

The full CI guide, with what fails a job and how to cache recordings, is [Run the replay in CI](/universal-mocker/guides/ci/).

## Invite your team

Select **Teammates invited** in the checklist, or run **Keploy: Invite teammates**. The Keploy app's [Add User](https://app.keploy.io/settings/users/add-user) page opens, where an admin adds them.

A teammate who clones the repository signs in and replays. The replay reads the committed `keploy.yml` and `keploy.lock`, and downloads the recordings the lock pins.

## Troubleshooting

- **"There is no keploy.lock yet, so CI has no recordings to replay".** Record your tests first, then wire CI.
- **"Keploy: Wire CI for this project needs Keploy CLI 3.9.13 or later".** Select **Update CLI**, or **Clear pin and update** if `keploy.cli.version` pins an older version. Other extension commands keep working on older pinned CLIs.
- **The CI row doesn't tick for a project in a subfolder.** A step at the repository's root counts only when it names the project: it runs in the project's folder (`working-directory`, `cd`, or `--lock <folder>/keploy.lock`), or gives a unique `--name`. A step that names no project counts only for a `keploy.yml` at the repository's root.
- **The step says it needs Git.** Turn `git.enabled` on, or install Git.
- **Stuck?** Write to support@keploy.io.
