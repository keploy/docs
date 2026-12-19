---
id: cli-commands
title: Keploy CLI commands
sidebar_label: CLI commands
description: The main keploy CLI commands, their usage line and the flags you need most, for Keploy CLI 3.9.
tags:
  - cli commands
keywords:
  - cli
  - documentation
  - commands
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

This page lists the `keploy` commands you use most, with the usage line and the key flags of each. It matches Keploy CLI 3.9.31. Every command has more flags than shown here: run `keploy <command> --help` to see all of them.

```bash
keploy [command] [flags]
```

Flags are written in kebab-case (`--container-name`, `--test-sets`). Keploy still accepts the older camelCase spellings, such as `--containerName`, but the help output and this page use kebab-case. A few flags exist only in camelCase, such as `--freezeTime` and `--disableMockUpload`.

## Global flags

These flags work with every command.

| Flag               | What it does                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--config-path`    | Folder that holds `keploy.yml`. Default: the current folder.                                                                                                                                                                                                                                                                                                                                                    |
| `--debug`          | Print debug logs.                                                                                                                                                                                                                                                                                                                                                                                               |
| `--json`           | Print output as JSON, for the commands that support it.                                                                                                                                                                                                                                                                                                                                                         |
| `--storage-format` | How test cases, mocks, reports and mappings are saved on disk: `yaml` (default) or `json`.                                                                                                                                                                                                                                                                                                                      |
| `--disable-ansi`   | Turn off colors in the logs.                                                                                                                                                                                                                                                                                                                                                                                    |
| `--k8s-proxy-auth` | Authenticate through a self-hosted `k8s-proxy` instead of the API server. Defaults on when `--k8s-proxy-url`, `KEPLOY_K8S_PROXY_URL`, or a login saved by `keploy login --k8s-proxy-url` provides a proxy URL (`cloud.k8sProxyUrl` in `keploy.yml` alone does not); pass `--k8s-proxy-auth=false` to opt out. See [Point the CLI at it](/docs/traffic-replay/connect-cluster/self-hosted/#point-the-cli-at-it). |
| `-v, --version`    | Print the Keploy version.                                                                                                                                                                                                                                                                                                                                                                                       |

## Commands at a glance

| Command                               | Use it to                                                                |
| ------------------------------------- | ------------------------------------------------------------------------ |
| [`record`](#record)                   | Record API calls and their dependency calls as test cases and mocks.     |
| [`test`](#test)                       | Replay recorded test cases and check the responses.                      |
| [`status`](#status)                   | See where your record and test loop stands, and the next command to run. |
| [`report`](#report)                   | Print the results of a test run.                                         |
| [`normalize`](#normalize)             | Accept new responses as the expected ones after an intended change.      |
| [`templatize`](#templatize)           | Turn values that flow between tests into templates.                      |
| [`sanitize`](#sanitize)               | Remove sensitive data from recorded test cases.                          |
| [`config`](#config)                   | Create `keploy.yml` or print every setting and its default.              |
| [`login`](#login) and `logout`        | Sign in to and out of your Keploy account.                               |
| [`app`](#app)                         | Create the Keploy app this repository records into.                      |
| [`service-account`](#service-account) | Create a scoped API key for CI.                                          |
| [`mock`](#mock)                       | Record and replay the dependency calls of your own test suite.           |
| [`k8s`](#k8s)                         | Connect a Kubernetes cluster to Keploy and record its services.          |
| [`cloud`](#cloud)                     | Replay tests from Keploy cloud and manage Keploy branches.               |
| [`dedup`](#dedup)                     | Find and remove tests that cover the same code.                          |
| [`mcp-install`](#mcp-install)         | Connect AI coding agents to Keploy over MCP.                             |
| [`skill`](#skill)                     | Install Keploy skills into AI coding agents.                             |
| [`update`](#update)                   | Install the latest Keploy release.                                       |

[Other commands](#other-commands) lists the rest.

## record

Records the API calls your app receives as test cases, and the calls it makes to databases and other services as mocks. Keploy saves them in a `keploy` folder in the current folder.

```bash
keploy record -c "<command that starts your app>" [flags]
```

| Flag                    | What it does                                                                                                                                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-c, --command`         | Command that starts your app.                                                                                                                                                                                                                                                           |
| `--container-name`      | Name of your app's Docker container, for Docker and Docker Compose apps.                                                                                                                                                                                                                |
| `-n, --network-name`    | Name of your app's Docker network.                                                                                                                                                                                                                                                      |
| `-b, --build-delay`     | Seconds to wait for the Docker container to build. Default `30`.                                                                                                                                                                                                                        |
| `-p, --path`            | Folder where the `keploy` folder is saved. Default: the current folder.                                                                                                                                                                                                                 |
| `--metadata`            | Key-value pairs saved in the test set's `config.yaml`. A `name` key becomes the test set name.                                                                                                                                                                                          |
| `--record-timer`        | Stop recording after this long, for example `5m`.                                                                                                                                                                                                                                       |
| `--pass-through-ports`  | Ports whose traffic Keploy leaves alone and does not mock.                                                                                                                                                                                                                              |
| `--proxy-port`          | Port of Keploy's proxy for outgoing calls. Default `16789`.                                                                                                                                                                                                                             |
| `--disableAutoReplay`   | Skip the replay that runs right after you stop recording with Ctrl+C.                                                                                                                                                                                                                   |
| `--static-dedup`        | Drop requests with the same schema as one already recorded. See [Static deduplication](/docs/keploy-cloud/static-deduplication/).                                                                                                                                                       |
| `--dedup-keep`          | With `--static-dedup`, how many requests of one schema to keep (1 to 10). Default `3`.                                                                                                                                                                                                  |
| `--custom-dedup-fields` | With `--static-dedup`, the fields whose values also decide what counts as a duplicate, as a JSON list of `{"method","path","statusCode","fields"}` entries. See [Static deduplication](/docs/keploy-cloud/static-deduplication/#keep-value-distinct-requests-with-custom-dedup-fields). |
| `--enable-obfuscation`  | Hide detected secrets in recorded test cases and mocks before they are saved.                                                                                                                                                                                                           |
| `--capture-packets`     | Also save the raw packets as `traffic.pcap`, and the TLS keys as `sslkeys.log`, in each test set folder.                                                                                                                                                                                |

```bash
# A native app
keploy record -c "node src/app.js"

# A Docker Compose app
keploy record -c "docker compose up" --container-name "my-app-container"

# Name the test set "mac"
keploy record -c "node src/app.js" --metadata "name=mac,env=production"
```

If the same `--metadata` key appears more than once, Keploy uses the last one.

:::note Podman
On Linux, with the Keploy that `install.sh` installs (v3.8.60 or later), an app started in rootful Podman with `podman run` or `podman compose` works the same way: `keploy record -c "podman compose up" --container-name "my-app-container"`. See [Platform requirements](/docs/concepts/platform-requirements/#podman) for what `podman compose` needs.
:::

To read a packet capture with the TLS traffic decrypted:

```bash
keploy record -c "node src/app.js" --capture-packets
tshark -r keploy/test-set-0/traffic.pcap -o tls.keylog_file:keploy/test-set-0/sslkeys.log
```

## test

Replays the recorded test cases against your app, serves the recorded mocks for its outgoing calls, and compares each response with the recorded one. Keploy saves a report for each test set in `keploy/reports/test-run-<n>/`.

```bash
keploy test -c "<command that starts your app>" [flags]
```

| Flag                                             | What it does                                                                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `-c, --command`                                  | Command that starts your app.                                                                              |
| `--container-name`, `-n, --network-name`         | Your app's Docker container and network, for Docker apps.                                                  |
| `-d, --delay`                                    | Seconds to wait for your app to start before the first test. Default `5`.                                  |
| `--health-url`                                   | URL Keploy polls until it answers 2xx, then starts the tests.                                              |
| `--api-timeout`                                  | Seconds to wait for each response from your app. Default `5`.                                              |
| `-t, --test-sets`                                | Test sets to run, for example `-t "test-set-1,test-set-3"`. Default: all.                                  |
| `-p, --path`                                     | Folder that holds the `keploy` folder. Default: the current folder.                                        |
| `--freezeTime`                                   | Set the app's clock to the recording time. See [Time freezing](/docs/keploy-cloud/time-freezing/).         |
| `--dedup`                                        | Collect per-test coverage to find duplicate tests. See [Deduplication](/docs/keploy-cloud/deduplication/). |
| `-l, --language`                                 | Your app's programming language.                                                                           |
| `--disableMockUpload`                            | Do not upload mocks to the Keploy mock registry. See [Mock registry](/docs/keploy-cloud/mock-registry/).   |
| `--useLocalMock`                                 | Use local mocks instead of fetching them from the cloud.                                                   |
| `--mappings`                                     | Create test-to-mock mappings if they are missing, and check them.                                          |
| `--remove-unused-mocks`                          | Remove mocks that no test used, for the test sets you ran.                                                 |
| `--ignore-ordering`                              | Ignore the order of array items in responses. Default `true`.                                              |
| `--keep-app-alive`                               | Start your app once for the whole run instead of once per test set.                                        |
| `--must-pass`                                    | Remove failing test cases so the run passes.                                                               |
| `--host`, `--port`, `--base-path`                | Send the tests to another host, port or base URL. With `--base-path`, Keploy does not start your app.      |
| `--skip-coverage`                                | Skip code coverage.                                                                                        |
| `--disable-line-coverage`                        | Show only total coverage, without the line-by-line preview, for JavaScript apps.                           |
| `--jacoco-agent-path`                            | Use your own JaCoCo agent jar for Java coverage.                                                           |
| `--mongo-password`                               | Password your app uses for MongoDB, so Keploy can mock the connection. No default.                         |
| `--proto-file`, `--proto-dir`, `--proto-include` | Proto files for gRPC tests, so responses are compared field by field.                                      |
| `--proxy-port`                                   | Port of Keploy's proxy for outgoing calls. Default `16789`.                                                |
| `--pass-through-ports`                           | Ports whose traffic Keploy leaves alone and does not mock.                                                 |

```bash
keploy test -c "node src/app.js" --delay 10
keploy test -c "docker compose up" --container-name "my-app-container" -t "test-set-1"
keploy test -c "node src/app.js" --proto-file "./protos/main.proto" --proto-include "./protos/common"
```

For gRPC tests, pass `--proto-file` or `--proto-dir`. Without them, Keploy compares the text form of the gRPC response, which is less precise.

## status

Reads the `keploy` folder of the service you run it in and prints a `NEXT` block: where the record and test loop stands and the command to run next.

```bash
keploy status [--path <folder>] [--json]
```

`keploy mock status` does the same for `keploy mock`.

## report

Prints the results of a test run. By default it shows the failed tests of the latest run, with a short diff of status, headers and body.

```bash
keploy report [flags]
```

| Flag                         | What it does                                                                        |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| `-t, --test-sets`            | Test sets to report. Default: all test sets in the latest run.                      |
| `--test-case` (alias `--tc`) | Only these test case IDs.                                                           |
| `--summary`                  | Print only the totals and a table per test set.                                     |
| `--full`                     | Show full expected and actual bodies (colored for JSON) instead of the short diff.  |
| `--format`                   | `text` (default), `junit` or `json`. `json` prints one JSON object per test result. |
| `-r, --report-path`          | Absolute path to one report file to read instead of the latest run.                 |
| `-p, --path`                 | Folder that holds the `keploy` folder. Default: the current folder.                 |

```bash
keploy report -t "test-set-1" --full
keploy report --summary
keploy report --format junit > report.xml
keploy report -r "/home/user/my-app/keploy/reports/test-run-1/test-set-1-report.yaml"
```

With `--format junit` or `--format json`, the report goes to stdout and the logs go to stderr, so you can pipe it, for example to `jq`.

### JSON output schema (`--format json`)

`--format json` emits NDJSON: one self-contained JSON object per test
result, newline-delimited, with test sets in sorted order and tests in
report order, so two runs over the same data produce byte-identical
output.

Every object carries a `schema_version` field. The current version is
`"1"`. It changes only for a breaking change (a field removed,
renamed, or given a different meaning); new optional fields are added
within the same version and must be safe to ignore.

| Field                                        | Meaning                                                                                                                                  |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `schema_version`                             | Schema version of this document (`"1"`).                                                                                                 |
| `test_run_id`, `test_set_id`, `test_case_id` | The run, set, and case this verdict belongs to.                                                                                          |
| `kind`                                       | Protocol kind of the test case (for example `Http`).                                                                                     |
| `status`                                     | The test's status (`PASSED`, `FAILED`, `OBSOLETE`, `IGNORED`). Read it together with `verdict_unknown` below.                            |
| `failure_categories`                         | Failure classifications for this test. Omitted when empty.                                                                               |
| `template_failures`                          | Template variable places the answer did not satisfy: `where`, `placeholder`, and `why` per entry. Omitted when empty.                    |
| `dependencies_checked`                       | Whether the per-test dependency assertion ran for this test. **Read this first** (see below).                                            |
| `dependencies_consumed`                      | How many recorded dependencies the test exercised. Meaningful only when `dependencies_checked` is true.                                  |
| `capture_verification`                       | Set-scoped capture outcome repeated on each verdict of the set: `incomplete` or `unverified`. Omitted when nothing was found or checked. |
| `capture_verification_reason`                | Why capture was incomplete or unverified.                                                                                                |
| `verdict_unknown`, `verdict_unknown_reason`  | Optional. `true` means Keploy could not judge this test (see below).                                                                     |
| `effects`                                    | Always present (possibly empty). One entry per **failed** dependency assertion — never passing ones.                                     |

Read these rules before keying automation on the output:

- **`verdict_unknown` trumps `status`.** When it is `true`, Keploy
  could not read or check something the verdict needed, and the
  `status` beside it (which can still say `PASSED`) is no verdict.
  The reason joins one clause per cause with `; `. The field is absent
  for judged tests, for `FAILED` tests, and for `IGNORED` tests.
- **`dependencies_checked: false` means "not asked", not "nothing
  lost".** The assertion did not run for this test (for example with
  `--base-path`, `--disable-mapping`, a set without a usable
  `mappings.yaml`, or a failed consumed-mock fetch), and `effects`
  is then empty. Only per-test-tier mocks are eligible for the
  assertion: session- and connection-tier mocks and DNS are excluded,
  so a recording whose mocks carry no per-test tier tag reports
  `dependencies_checked: false` on every verdict. That is the honest
  answer, not a run failure.
- **`effects` lists only failed assertions.** Each entry has `name`,
  `type` (a stable protocol family such as `postgres`, never a parser
  version), `key`, `expected`, `actual`, and `matched`. Presence
  failures use `"key": "presence"`. When more dependencies were lost
  than the per-test cap allows individually, one overflow entry with
  `"key": "missing_count"` stands in for the rest: key on `matched`
  and `key`, never on parsing `name`. The documented check for "this
  test lost a dependency" is `dependencies_checked && any(effects[].matched == false)`.
- A lost-dependency claim means "not observed during this test's
  window", not "never made": a call the app makes after writing its
  response falls outside that test's window and is attributed to
  the next test when one follows. After the final test's response
  there is no next window, so the call is outside every test
  window and attributed to no test — the final test's claim is
  unchanged ("not observed in its window").

Example object:

```json
{
  "schema_version": "1",
  "test_run_id": "test-run-3",
  "test_set_id": "test-set-0",
  "test_case_id": "test-1",
  "kind": "Http",
  "status": "FAILED",
  "failure_categories": ["DEPENDENCY_MISSING"],
  "dependencies_checked": true,
  "dependencies_consumed": 7,
  "effects": [
    {
      "name": "deps[0] postgres PostgreSQL INSERT (presence)",
      "type": "postgres",
      "key": "presence",
      "expected": "consumed",
      "actual": "not consumed",
      "matched": false
    }
  ]
}
```

## normalize

Updates the expected responses of failed test cases to what your app returned in a test run. Use it after an intended change to your API.

Normalize checks the [risk](/docs/running-keploy/risk-profile-analysis/) of each failure. It updates LOW and MEDIUM risk failures, and skips HIGH risk failures with a message, unless you pass `--allow-high-risk`.

```bash
keploy normalize [flags]
```

| Flag                | What it does                                                        |
| ------------------- | ------------------------------------------------------------------- |
| `--test-run`        | Test run to take the new responses from. Default: the latest.       |
| `--tests`           | Test sets and test cases to update. Default: all failed tests.      |
| `--allow-high-risk` | Also update tests that failed with HIGH risk (breaking changes).    |
| `-p, --path`        | Folder that holds the `keploy` folder. Default: the current folder. |

```bash
keploy normalize --test-run "test-run-10" --tests "test-set-1:test-1 test-2,test-set-2"
```

In `--tests`, separate test sets with commas. After a test set, add `:` and a space-separated list of test cases to update only those.

## templatize

Finds values that one test's response returns and a later request sends, such as IDs and tokens, and replaces them with templates so the tests keep passing when the values change. See [Keploy templatize](/docs/running-keploy/keploy-templatize/).

```bash
keploy templatize [-t "test-set-1,test-set-3"] [-p <path>]
```

Without `-t`, it templatizes every test set.

## sanitize

Removes sensitive data from recorded test cases.

```bash
keploy sanitize [-t "test-set-1"] [-p <path>]
```

## config

Creates `keploy.yml`, or prints every setting with its default. See [Configuration file](/docs/running-keploy/configuration-file/).

```bash
keploy config --generate [--path <folder>] [--force]
keploy config defaults [-o <file>] [--force]
```

| Command or flag                  | What it does                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| `keploy config --generate`       | Write `keploy.yml` with only the settings that differ from the defaults.             |
| `-p, --path`                     | Folder to write `keploy.yml` in. The folder must exist. Default: the current folder. |
| `--force`                        | Overwrite an existing `keploy.yml` without asking.                                   |
| `keploy config defaults`         | Print every setting and its default value.                                           |
| `keploy config defaults -o FILE` | Save them to a file instead.                                                         |

## login

Signs you in to your Keploy account with a browser. If a browser can't open, Keploy prints a link and a code that you can approve from any device. `keploy logout` signs you out and removes a saved self-hosted login.

```bash
keploy login [flags]
keploy logout
```

| Flag              | What it does                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--no-wait`       | Print the sign-in link and code and exit. Collect the session later with `--finish`. For machines with no browser and for AI agents.                                                                                                                                                                                                                                                                                           |
| `--finish`        | Collect the session for a `--no-wait` sign-in. Waits up to 70 seconds, and you can run it again until the code expires.                                                                                                                                                                                                                                                                                                        |
| `--attempt`       | With `--finish`: collect only the sign-in with this attempt ID.                                                                                                                                                                                                                                                                                                                                                                |
| `--new`           | With `--no-wait`: drop the waiting code and start a new one.                                                                                                                                                                                                                                                                                                                                                                   |
| `--fresh`         | Sign in again in the browser, for actions that need a recent sign-in, such as creating service accounts. Refused while an API key is set.                                                                                                                                                                                                                                                                                      |
| `--json`          | With `--no-wait` or `--finish`: print one JSON `NEXT` block on stdout, logs on stderr.                                                                                                                                                                                                                                                                                                                                         |
| `--show`          | Print the API key (last 4 characters) and `k8s-proxy` URL in use, and where each comes from, without signing in.                                                                                                                                                                                                                                                                                                               |
| `--manual-login`  | Type an API key in the terminal instead of using a browser.                                                                                                                                                                                                                                                                                                                                                                    |
| `--api-key`       | Use this API key. `keploy login --api-key` saves the checked key in `~/.keploy/cred.yaml`.                                                                                                                                                                                                                                                                                                                                     |
| `--k8s-proxy-url` | Self-hosted `k8s-proxy` ingress URL to sign in against (falls back to `KEPLOY_K8S_PROXY_URL`). Setting it turns on `--k8s-proxy-auth` by default (pass `--k8s-proxy-auth=false` to opt out), checks the key at that proxy, and saves both key and URL in `~/.keploy/cred.yaml` (mode `0600`) so later commands need neither. See [Point the CLI at it](/docs/traffic-replay/connect-cluster/self-hosted/#point-the-cli-at-it). |

```bash
# Sign-in split in two steps, for headless machines and AI agents
keploy login --no-wait --json
keploy login --finish --json
```

In CI, don't sign in. Set `KEPLOY_API_KEY` from a secret instead; [`service-account`](#service-account) creates one.

`--fresh` is refused while `KEPLOY_API_KEY` or `~/.keploy/cred.yaml` holds an API key, because Keploy always presents the API key first. Unset the variable or run `keploy logout` first. For a fresh sign-in in two steps, run `keploy login --no-wait --fresh --json`, then the `--finish` command in the JSON `run` field (it includes `--attempt=<id>`).

### Mutually exclusive flags and constraints

- `--no-wait` cannot be combined with `--finish`, `--manual-login`, or `--show`.
- `--finish` cannot be combined with `--no-wait`, `--manual-login`, `--new`, `--show`, or `--fresh`.
- `--fresh` cannot be combined with `--finish`, `--manual-login`, `--api-key`, or `--show`.
- `--show` cannot be combined with `--no-wait`, `--finish`, `--manual-login`, or `--fresh`.
- `--json` works only with `--no-wait` or `--finish`; `--new` works only with `--no-wait`; `--attempt` works only with `--finish`.
- `--no-wait`, `--finish`, and `--fresh` sign in with the api-server, not through `k8s-proxy`: pass `--k8s-proxy-auth=false`, unset `KEPLOY_K8S_PROXY_URL` / `KEPLOY_K8S_PROXY_AUTH`, or run `keploy logout` to remove a saved self-hosted login.

## app

Creates the Keploy app the repository records into, or reuses the app with the same name, and saves its ID as `mock.appId` in `keploy.yml`. Commit `keploy.yml` afterwards.

```bash
keploy app create [--name <name>] [--json]
```

Without `--name`, the app is named after the git repository's folder, or the current folder outside a repository.

## service-account

Creates a scoped API key for CI. The key belongs to a service account that holds one role on one Keploy app. An admin of the app's organization signs in again in the browser before approving it, and Keploy refuses any role the admin is not allowed to grant. An existing service account matching `--name` is reused if it holds only this role on this app (or no roles yet). Keploy saves the key to a GitHub Actions secret or a file, and never prints the key unless you pass `--print-key`.

```bash
keploy service-account key create --role <ROLE> (--to-gh-secret <NAME> | --to-file <PATH> | --print-key) [flags]
```

```bash
# Save to a GitHub Actions secret (passed to gh on stdin)
keploy service-account key create --role MOCK_READER --to-gh-secret KEPLOY_API_KEY

# Save to a new owner-only file for a given app
keploy service-account key create --app APP_ID --role MOCK_READER --to-file ~/keploy-ci.key
```

Replace `APP_ID` with your Keploy app's ID.

| Role          | Plans         | What the key can do on the app                                       |
| ------------- | ------------- | -------------------------------------------------------------------- |
| `MOCK_READER` | Free and paid | Read mock recordings and upload replay reports in CI. Cannot record. |
| `UI_READER`   | Free and paid | Read UI capture status, flows, journeys and test runs.               |
| `UI_RUNNER`   | Free and paid | Run `keploy ui run` in CI.                                           |
| `ATG_RUNNER`  | Paid          | Run API test suites in CI (`keploy test-suite --cloud`).             |
| `ITG_RUNNER`  | Paid          | Replay recorded integration tests in CI (`keploy cloud replay`).     |

| Flag                              | What it does                                                                                                                                                         |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--app`                           | App ID. Default: `mock.appId` in `keploy.yml`.                                                                                                                       |
| `--role`                          | The one role the service account holds.                                                                                                                              |
| `--to-gh-secret`                  | Save the key as this GitHub Actions secret, through `gh`. `--repo [HOST/]OWNER/REPO` picks another repository (valid only with `--to-gh-secret`).                    |
| `--to-file`                       | Save the key to a new file with mode `0600`. Never overwrites an existing file, and is refused inside a git repository unless git ignores the file.                  |
| `--print-key`                     | Print the key on stdout.                                                                                                                                             |
| `--name`                          | Service account name. Default: `ci-<role>-<app id>`. Reused if it holds only this role on this app.                                                                  |
| `--key-name`                      | Key name. Default: the service account name.                                                                                                                         |
| `--ttl-days`                      | Days until the key expires, 1 to 365. Default: 90.                                                                                                                   |
| `--rotate`                        | Revoke the account's other keys once the new one exists.                                                                                                             |
| `--no-wait`, `--finish`, `--json` | Split the approval in two steps, for AI agents. `--finish` takes no key or destination flags; `--json` reports `auth_pending`, `sa_key_created`, or `sa_key_failed`. |

Pass exactly one of `--to-gh-secret`, `--to-file` or `--print-key`. On the Free plan, an organization keeps one live service-account key across `MOCK_READER`, `UI_READER` and `UI_RUNNER`; pass `--rotate` to replace it.

```bash
# Two-step flow for AI agents
keploy service-account key create --role MOCK_READER --to-gh-secret KEPLOY_API_KEY --no-wait --json
keploy service-account key create --finish --json
```

While the approval is pending, `--finish` exits with code `5` and `phase: "auth_pending"`; run it again. Once saved, `--finish --json` returns `phase: "sa_key_created"` (or `phase: "sa_key_failed"` on failure). When the key is created but can't be saved (for example, `gh secret set` fails), Keploy writes it once to `~/.keploy/sa-key-recovery.json` (mode `0600`) and reports `store_failed`. While `~/.keploy/sa-key-recovery.json` is waiting, Keploy refuses to create a new key. Fix the problem and run `keploy service-account key create --finish` to save it, or delete the file and revoke the key in **Settings > Service accounts**.

See [Run the replay in CI](/docs/universal-mocker/guides/ci/) for full CI workflows.

## mock

Records the calls your own test suite makes to its dependencies, and replays them so the suite runs with the dependencies off. See [Mock your tests](/docs/universal-mocker/mock-your-tests/).

```bash
keploy mock record -c "TEST_COMMAND"
keploy mock replay -c "TEST_COMMAND"
keploy mock status
```

Replace `TEST_COMMAND` with the command that runs your tests.

| Command                | What it does                                                                                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `keploy mock record`   | Runs your test command and records its outgoing calls into a mock set (`--name`, default `default`).                                                      |
| `keploy mock replay`   | Runs your test command with those calls answered from the mock set. `--on-miss` (`fail`, `passthrough` or `record`) decides what an unrecorded call gets. |
| `keploy mock status`   | Prints a `NEXT` block: what the recordings prove and the command to run next. `--json` prints it as JSON.                                                 |
| `keploy mock upload`   | Uploads mocks to the Keploy mock registry.                                                                                                                |
| `keploy mock download` | Downloads mocks from the Keploy mock registry.                                                                                                            |
| `keploy mock ci`       | Prints how to replay this project's tests in CI, for the CI the repository uses.                                                                          |

`keploy mock` also has `diff`, `patch`, `publish`, `pull` and `register`. Run `keploy mock --help` for them.

With `KEPLOY_PROVEN=1` set, `keploy mock record` also judges every test it records, and `keploy mock replay` runs only the tests it kept. These commands run only with the switch:

| Command                                          | What it does                                                                                       |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `keploy mock explain <test>`                     | Says why a test is skipped or run, with its evidence and its recorded calls.                       |
| `keploy mock quarantine <test> --reason "<why>"` | Skips a test in CI, with your reason, until it's recorded again. `--undo` runs it again.           |
| `keploy mock check`                              | Reads the recordings offline and names each mistake a hand edit made, with its file, line and fix. |
| `keploy mock judge`                              | Judges the recordings again, for example after a Keploy upgrade.                                   |

See [Prove each test offline](/docs/universal-mocker/mock-your-tests/#proven).

## k8s

Connects a Kubernetes cluster to Keploy and records its services.

```bash
keploy k8s <command> [--context <kube context>] [--json]
```

| Command                   | What it does                                                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `keploy k8s setup`        | Sets up Keploy on a cluster and records a service, step by step. The one command to give a coding agent.                      |
| `keploy k8s connect`      | Installs the `k8s-proxy` into the cluster and checks that it is connected. `--mode` picks `daemonset` (default) or `sidecar`. |
| `keploy k8s apps`         | Lists the deployments Keploy can record.                                                                                      |
| `keploy k8s record start` | Starts recording a service (`--app <namespace>.<deployment>`). This recreates the deployment's pods once.                     |
| `keploy k8s record stop`  | Stops recording. Keploy then replays the captured tests.                                                                      |
| `keploy k8s status`       | Shows where the cluster and service are in the Keploy loop, and the next step.                                                |
| `keploy k8s values`       | Shows the `k8s-proxy` settings you can change, and the commands that change and undo them.                                    |

```bash
keploy k8s setup
keploy k8s connect --context kind-keploy
keploy k8s record start --app default.orders --confirm
```

See [Set up](/docs/developer/setup/) for the Console flow.

## cloud

Replays tests stored in Keploy cloud, and manages Keploy branches for pull requests.

```bash
keploy cloud replay --app <namespace.deployment> --cluster "<cluster>" [flags]
keploy cloud status
```

`keploy cloud` also has `triage`, `accept`, `restore-test`, `review`, `branch-commit`, `branch-merge` and `branch-rebase`. See [Cloud replay](/docs/keploy-cloud/cloud-replay/) for every `replay` flag, and [Run on every pull request](/docs/traffic-replay/run-in-ci/) for pull request pipelines.

## dedup

Reads the coverage data that `keploy test --dedup` saved and lists the test cases that cover the same code in `duplicates.yaml`. See [Deduplication](/docs/keploy-cloud/deduplication/).

```bash
keploy dedup [flags]
```

| Flag        | What it does                                                                |
| ----------- | --------------------------------------------------------------------------- |
| `--rm`      | Move the duplicates into `dedupDropped/`. You can restore them for 30 days. |
| `--keep`    | How many passing tests to keep in each group of duplicates (1 to 10).       |
| `--restore` | Move the tests in `dedupDropped/` back into their test sets.                |
| `--purge`   | Delete the tests in `dedupDropped/` for good.                               |

## mcp-install

Creates an MCP token and adds the Keploy MCP server to your AI coding agent's config. See [Use Keploy with AI coding agents](/docs/running-keploy/use-with-ai-agents/).

Recording, mocking and replay don't need MCP: install the [skills](#skill) instead. Use `mcp-install` only for the API Testing and UI Testing tools.

```bash
keploy mcp-install --editor AGENT
keploy mcp-install --all
```

Replace `AGENT` with the coding agent, such as `claude-code`.

| Flag           | What it does                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| `--editor`     | One agent: `claude-code`, `cursor`, `windsurf`, `claude-desktop`, `codex`, `antigravity` or `github-copilot`. |
| `--all`        | Every MCP-aware agent found on this machine (not GitHub Copilot, which you add with `--editor`).              |
| `--scope`      | `global` (default, per user) or `project` (the current folder) for agents that support it.                    |
| `--rotate`     | Create a new token and revoke the old one. Every agent you connected before needs `mcp-install` again.        |
| `--show-token` | Print the real token in the copy-paste blocks. Off by default.                                                |

## skill

Installs Keploy's skills into the coding agents it finds on your machine: Claude Code, Cursor, Codex, Antigravity and GitHub Copilot. `keploy skill list` lists the skills and supported agents.

```bash
keploy skill install [skill...] [flags]
keploy skill list
```

| Flag        | What it does                                                             |
| ----------- | ------------------------------------------------------------------------ |
| `--agent`   | Install for these agents only, for example `--agent claude-code,cursor`. |
| `--all`     | Install for every supported agent, whether or not Keploy finds it.       |
| `--project` | Install into the current repository instead of your home folder.         |
| `--dry-run` | List every file the install would write, and write nothing.              |
| `--json`    | Report what was installed where as one JSON object.                      |

## update

Installs the latest Keploy release over the binary you are running.

```bash
keploy update
```

### Automatic updates

Keploy also updates itself:

- Before a command starts, Keploy checks for a newer release, at most once an hour (or 10 minutes after a failed check). The check takes at most 3 seconds.
- When there is a newer release, Keploy downloads it, verifies its SHA-256 checksum, replaces the binary and runs your command on the new version.
- When it can't update (offline, binary not writable, checksum mismatch, or another Keploy run is using the binary), Keploy prints a warning on stderr and runs your command on the version you have.
- The install script puts Keploy in `~/.keploy/bin`, which your user can write to. An older install in `/usr/local/bin` can update only as root: run `curl -fsSL https://keploy.io/install.sh | bash` to move it, or `sudo keploy update` for each release.
- Keploy does not replace itself when it runs from the Docker image, Homebrew, Nix, Snap or the VS Code extension, in self-hosted runs that use a `k8s-proxy` login, or when it is a build from your organization's release channel (a version with a suffix, such as `3.8.112-4f2a9c1d`).

To turn automatic updates off, for example to keep a CI pipeline on one version, set `KEPLOY_DISABLE_AUTO_UPDATE`:

```bash
export KEPLOY_DISABLE_AUTO_UPDATE=1
keploy test -c "APP_COMMAND"
```

Replace `APP_COMMAND` with the command that starts your app.

The values `1`, `true`, `yes` and `on` turn it off. `keploy update` still works when you run it.

`sudo keploy` doesn't find a binary in `~/.keploy/bin`, and plain `sudo` drops environment variables. Keploy asks for `sudo` itself when a command needs it. To run it as root yourself, use `sudo -E env PATH="$PATH" keploy`.

## Other commands

Run `keploy <command> --help` for the usage and flags of each.

| Command                                                                     | What it does                                                                                              |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `agent`                                                                     | Starts the Keploy agent that hooks the app and runs the proxy. Keploy runs it for you.                    |
| `ca`                                                                        | Manages Keploy's certificate authority on this host (`keploy ca clean`).                                  |
| `ci`                                                                        | Sets up and checks CI pipelines for Keploy (`setup`, `doctor`, `credential`, `audit`).                    |
| `console`                                                                   | Opens local test reports in the Keploy console. See [Keploy console](/docs/keploy-cloud/keploy-console/). |
| `contract`                                                                  | Generates, downloads and tests API contracts.                                                             |
| `coverage`                                                                  | Uploads the per-test code coverage `keploy test` saved (`keploy coverage upload`).                        |
| `create-branch`, `list-branches`, `commit-branch`, `merge-branch`           | Manage branches on a Keploy app.                                                                          |
| `debug`                                                                     | Helps reproduce and debug Keploy failures locally.                                                        |
| `diff`                                                                      | Compares two test runs and prints regressions and fixes: `keploy diff test-run-1 test-run-2`.             |
| `example`                                                                   | Prints example record and test commands.                                                                  |
| `export`, `import`                                                          | Export Keploy tests as a Postman collection, or import one.                                               |
| `fix`                                                                       | Classifies failing API tests for self-healing.                                                            |
| `health`                                                                    | Health probe used inside Kubernetes.                                                                      |
| `licenses`                                                                  | Prints Keploy's license and third-party notices.                                                          |
| `proto`                                                                     | Uploads a release's `.proto` files so its gRPC tests show field names.                                    |
| `sandbox`                                                                   | Local sandbox commands.                                                                                   |
| `test-gen`                                                                  | Generates and runs AI-written API tests (`run`, `coverage`, `init`).                                      |
| `test-suite`, `create-test-suite`, `update-test-suite`, `test-suite-format` | Run, create, update and describe API test suites.                                                         |
| `ui`                                                                        | Captures, tests and reports UI flows. See [UI capture CLI](/docs/ui-capture/cli/).                        |
| `upload`                                                                    | Uploads a recorded test set to Keploy (`keploy upload test-set`).                                         |

## Related

- [Configuration file](/docs/running-keploy/configuration-file/): set these flags once in `keploy.yml`.
- [Recording filters](/docs/running-keploy/recording-filters/): control which requests get recorded.
- [Keploy templatize](/docs/running-keploy/keploy-templatize/): details on the `templatize` command.
- [Keploy passthrough](/docs/running-keploy/keploy-passthrough/): using the `--pass-through-ports` flag.
