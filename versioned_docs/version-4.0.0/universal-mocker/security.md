---
id: security
title: Security and data
sidebar_label: Security and data
description: "For a security review of Keploy Universal Mocker: the privileges the keploy CLI needs on each platform, what leaves your machine and to which host, where recordings and keys are kept, how secrets are hidden, and what a replay lets out."
keywords:
  - keploy security
  - universal mocker security
  - ebpf permissions
  - keploy telemetry
  - ci key
  - secret obfuscation
  - network isolation
---

This page collects what a security reviewer asks about Keploy Universal Mocker, with a link to the page that has the detail for each answer.

## What runs where

Universal Mocker is the `keploy` CLI. It runs on a developer machine or a CI runner, around your own test command (`keploy mock record -c "TEST_COMMAND"`, then `keploy mock replay -c "TEST_COMMAND"`). It sits between your tests and the databases and services they call. See [How it works](/docs/universal-mocker/how-it-works/).

### Privileges per platform

|                        | Linux                                                                                                                                               | macOS                                                                                    | Windows (x64)                                                                                                                                                                                                                                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How calls are captured | eBPF                                                                                                                                                | Userspace interception                                                                   | Userspace interception                                                                                                                                                                                                                                                                                                    |
| Privileges             | Keploy's agent runs as root. Keploy starts it with `sudo` unless you run Keploy as root                                                             | No `sudo` or admin rights                                                                | No administrator                                                                                                                                                                                                                                                                                                          |
| HTTPS calls            | Keploy adds this run's CA to the system trust store (and to Chromium's NSS database when `certutil` is installed), and removes it when the run ends | Keploy adds its CA in memory, inside each process it starts. Your keychain isn't changed | From Keploy CLI 3.13.0, Keploy adds no certificate to Windows or to your JDK. Java 8+ and .NET record in-process and trust no Keploy certificate (passively without routing the app's connections through a proxy or adding a JDK truststore from 3.13.1); Node.js, Python, Go 1.27+, and replays use Keploy's per-run CA |

On Linux and macOS (and on Windows for Node.js, Python, Go 1.27+, and replays), Keploy reads HTTPS by answering each TLS handshake with a certificate from its own per-run certificate authority (CA). The launched process inherits variables pointing at that CA (`NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `REQUESTS_CA_BUNDLE`, and `CARGO_HTTP_CAINFO`), and on Linux, macOS, and Windows replays Java also gets a truststore through `JAVA_TOOL_OPTIONS` (Java and .NET recording on Windows ignores the four CA variables and trusts no Keploy certificate). Older Keploy versions left one fixed CA in the system trust store: `sudo keploy ca clean` removes it. See [HTTPS: do I need to trust Keploy's certificate?](/docs/keploy-explained/common-errors/#https-ca) and [Windows](/docs/universal-mocker/vscode/windows/#no-certificate-to-trust).

When Keploy can't get the kernel privileges it needs, it exits with code `3`. See [Exit codes](/docs/universal-mocker/reference/#exit-codes).

**CI runners.** The job runs on Linux as root or with passwordless `sudo`. GitHub-hosted runners allow it. A job that runs in a container needs a privileged one, and a self-managed GitLab runner runs a job privileged only with `privileged = true` in its `config.toml`. See [Run the replay in CI](/docs/universal-mocker/guides/ci/).

**Docker.** Per-test judged `keploy mock` commands run natively on the host and refuse Docker test commands. For containerised `keploy record`/`keploy test` and Docker Compose apps, only the app and the Keploy agent run by default, and `--compose-deps` also starts the dependency services. `--from-container` re-creates an already running container under Keploy's own namespaces.

**The agent's API.** For per-test checks, Keploy gives your test process the agent's address (`KEPLOY_MOCK_AGENT`) and a token (`KEPLOY_MOCK_AGENT_TOKEN`). The API is authenticated: a call without the token is rejected with `401`.

**VS Code.** In a workspace you haven't trusted, recording, replaying and sign-in stay off, because Keploy runs your project's own test command. See [Commands and settings](/docs/universal-mocker/vscode/commands-and-settings/#untrusted-workspaces).

### Installing and updating the CLI

- The install script comes from `keploy.io` (`https://keploy.io/install.sh`, and `https://keploy.io/ent/install.sh` in the CI examples).
- Without `KEPLOY_DISABLE_AUTO_UPDATE` set, a command first installs the newest Keploy release when there is one. Set it in a pinned pipeline. `keploy mock ci` pins the install line to your release and sets it.
- The VS Code extension installs the CLI in `~/.keploy/bin/keploy` (on Windows, `%LOCALAPPDATA%\.keploy\bin\keploy.exe`) with no root, `sudo` or administrator, and checks it against the SHA-256 checksum Keploy publishes. `keploy.exe` is signed by Keploy Inc. If `keploy.io` is blocked, the extension falls back to Keploy's release mirror.

## What leaves your machine

Where your recordings are kept decides what leaves. See [Ways to store and verify recordings](/docs/universal-mocker/how-it-works/#ways-to-store-and-verify-recordings).

|                   | In the repository (`--local`)                                       | Keploy Cloud                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Turn it on        | `--local`, `mock.local: true` in `keploy.yml`, or `MOCK_LOCAL=true` | The default once you are signed in. Without `--local`, Keploy asks you to sign in first                                                                                                                                         |
| Keploy account    | Not needed: no sign-in and no API key                               | Needed: `keploy login`, or an API key in `KEPLOY_API_KEY`                                                                                                                                                                       |
| The recordings    | Stay on disk, in `keploy/<set>/`. You commit them                   | Uploaded to Keploy Cloud after a record, with any credentials they captured, and downloaded before a replay                                                                                                                     |
| What else is sent | Telemetry, below                                                    | `keploy.lock`, listed under your git branch after a record (`--register`, on by default), and as Keploy main after a green replay on main in CI. A replay's run report (`--disableReportUpload` turns it off). Telemetry, below |

- Keploy never publishes to main. A record lists the lock of a branch that merges into main, never main's own.
- Sign-in uses `app.keploy.io` and `api.keploy.io`. The Keploy Console is at `app.keploy.io`.
- For a self-hosted Keploy, the CLI can sign in and work through your k8s-proxy (`--k8s-proxy-url` or `KEPLOY_K8S_PROXY_URL`), for example from CI with no direct internet access. See [`keploy login`](/docs/universal-mocker/reference/#keploy-login).
- Keploy's server records activity through your signed-in account (sign-ins, uploaded recordings and replays, CI runs) as part of the service.

### Telemetry

**The CLI** sends telemetry unless you turn it off:

- events about runs, such as how many tests and mocks a recording made and how a test run ended, with an installation ID, your OS and the Keploy version;
- sign-in events, with your Keploy account's email address and IDs;
- crash reports, with the run's log and the machine's host name.

Events go to `telemetry.keploy.io`, and crash reports to Sentry. Turn it off with `disableTele: true` in `keploy.yml`, `KEPLOY_DISABLETELE=true` in the environment, or `--disable-tele` on one command. Any one covers the agent too, even when it runs through `sudo`. See [Telemetry](/docs/keploy-explained/common-errors/#telemetry).

**The VS Code extension** sends its own product-analytics events, to `telemetry.keploy.io`, and also to `api.keploy.io` with your session while you're signed in. They carry VS Code's machine ID and values such as file paths, hostnames, IP addresses, repository names, email addresses and error text. They never carry source code or file contents, and API keys, tokens, passwords and `Authorization` values are redacted before an event leaves your machine. Set `keploy.telemetry.enabled` to `false` (or VS Code's `telemetry.telemetryLevel` to `off`), and every CLI the extension starts also gets `KEPLOY_DISABLETELE=true`. See [Telemetry](/docs/universal-mocker/vscode/commands-and-settings/#telemetry).

### Coding agents

Keploy's mocking skill drives the CLI and doesn't use Keploy's MCP server. To sign in, the coding agent runs `keploy login --no-wait --json` and shows you a page and a code. You approve in your own browser: the agent never opens the page, types the code or asks for a password. Set up from VS Code, the agent asks you before any step that needs your sign-in, or that changes more than `keploy.yml`, `keploy.lock` and your test files. See [Coding agents](/docs/universal-mocker/guides/coding-agents/#sign-in-from-your-agents-shell).

## Where recordings are stored

| What                                  | Where                                                                                                                                                   | In git                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Recordings, with `--local`            | `keploy/<set>/mocks.yaml`, with `last-record.yaml` (the command the set was recorded with)                                                              | Committed                                  |
| Recordings, in Keploy Cloud           | Keploy Cloud, on the Keploy branch named after your git branch                                                                                          | `keploy/.gitignore` keeps `mocks.yaml` out |
| `keploy.yml` and `keploy.lock`        | The project's root                                                                                                                                      | Committed                                  |
| Run files, such as `last-replay.yaml` | `keploy/<set>/`                                                                                                                                         | `keploy/.gitignore` keeps them out         |
| Run files and staged recordings       | `.keploy-run/`, and `.keploy-run/staging/` for a recording whose publish failed                                                                         | Its own `.gitignore` holds `*`             |
| Downloaded recordings                 | `~/.cache/keploy/mocks`, each named by its hash                                                                                                         | No                                         |
| The run's full log                    | The path each run prints under its banner, such as `/tmp/keploy-logs-2951337140.txt`                                                                    | No                                         |
| Your sign-in                          | The CLI stores the session, and the extension, your terminal and your coding agent share it. An API key can also be configured in `~/.keploy/cred.yaml` | No                                         |

`keploy login --show` prints the API key in use (its last 4 characters only) and where it comes from. `keploy logout` signs you out.

**Integrity.** `keploy.lock` names each recording by the `sha256` digest of its bytes, so a recording can't change under the lock, and a replay refuses a recording it can't verify. See [keploy.yml and keploy.lock](/docs/universal-mocker/guides/keploy-yml-and-lock/#what-it-pins).

**How long they are kept.** These docs don't list a retention period for recordings in Keploy Cloud. For a retention commitment, ask Keploy.

## How secrets are handled

**Recordings hold real traffic.** `mocks.yaml` holds each call as it was made, such as its URL and headers, with its answer, such as its status code and body. Signed in, each recording is uploaded with any credentials it captured. To keep credentials off Keploy's servers, record against test credentials. See [What goes out](/docs/universal-mocker/vscode/commands-and-settings/#what-goes-out).

**Logs and mismatch reports omit payload content by default (Keploy Enterprise).** To avoid writing sensitive request or response payloads into terminal output, log files, or mismatch reports, Keploy Enterprise omits raw payload content by default. Set `KEPLOY_LOG_CONTENT=1` when debugging locally if you want raw request and response payloads included in logs and mismatch reports.

**Obfuscation.** `--enable-obfuscation` on `keploy mock record` and `keploy mock replay` obfuscates detected secrets in what is recorded, published and reported. Its default comes from `record.enableObfuscation` in `keploy.yml`, which is `false`. Hashed secrets such as bcrypt are replaced too, so a test that checks a password against a recorded hash needs obfuscation off. See the [reference](/docs/universal-mocker/reference/#keploy-mock-record).

**Database logins at replay.** A replay needs no real database password: for PostgreSQL, Keploy lets the client in without checking its password, and for MySQL it doesn't compare the password the client sends.

**CI keys.** CI replays with a key that holds only the **MOCK_READER** role: it reads the app's recordings and uploads the replay report, and does nothing else. See [Make a CI key](/docs/universal-mocker/guides/ci/#step-1-make-a-ci-key).

- `keploy service-account key create --role MOCK_READER --to-gh-secret KEPLOY_API_KEY` asks you to sign in again in the browser, and only an admin of the app's company can approve it. It sets the key as a repository secret through `gh` and never prints it.
- `--to-file` writes a new file with mode `0600`, and refuses a path inside a git repository unless git ignores it. Put its contents in your CI's secrets, then delete the file.
- A key expires after `--ttl-days` (1 to 365, default 90). `--rotate` revokes the account's other keys once the new one is made.
- A CI key can replay but can't record: Keploy Cloud refuses the recordings it uploads. It also can't turn the app's recording pin on or off.
- GitHub gives no repository secrets to a pull request from a fork, so its replay can't sign in. On GitLab, make the key a masked variable that isn't protected.

**What to keep out of git.**

| Where the recordings live                            | Commit                                                          | Keploy keeps out of git                                          |
| ---------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------- |
| Keploy Cloud                                         | `keploy.yml` and `keploy.lock`                                  | `.keploy-run/`                                                   |
| In the repository (`mock.local: true`, or `--local`) | `keploy.yml` and `keploy/`, with `keploy/.gitignore` as written | `.keploy-run/`, and the run files that `keploy/.gitignore` lists |

Never print or commit `KEPLOY_API_KEY`.

## Network isolation in replay

A replay answers each call from the recording. See [Network isolation in replay](/docs/universal-mocker/guides/network-isolation/).

| The call                                | What the replay does                                                                                                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A connection the recording has          | Answered from the recording. The real service is never asked                                                                                                                                           |
| A connection the recording doesn't have | Never reaches the real service. An HTTP call gets `502 Bad Gateway`, and the replay names it (`--on-miss fail`, the default)                                                                           |
| A DNS lookup the recording doesn't have | Keploy answers it itself (on your machine, with `127.0.0.1`). The host's and public resolvers are not asked. In a Docker replay, a name on the replay's Docker network still goes to Docker's resolver |
| UDP that isn't DNS, ICMP, raw sockets   | Not intercepted: they reach their real destination, and Keploy doesn't report them                                                                                                                     |
| A process Keploy couldn't follow        | Its calls go to the real service, and the replay reports `failedBy: capture_incomplete`                                                                                                                |

These flags let a call out on purpose. Each prints a line that starts with `real egress opened by`, and the replay's `keploy/<set>/last-replay.yaml` records `isolated: false` with the reason.

| Flag                        | What it lets out                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `--on-miss passthrough`     | Any call that matches no recording reaches the real destination                                              |
| `--on-miss record`          | Any call that matches no recording reaches the real destination and is appended to the recording             |
| `--pass-through-ports PORT` | Every connection to that port, to any host, goes to the real destination. Keploy doesn't see it              |
| `--allow-egress dns`        | A DNS lookup the recording doesn't have goes to the resolvers in `/etc/resolv.conf`. `dns` is the only value |

Every replay also lets out the port `keploy mock` uses to talk to its own agent. In CI, the replay lets no download out, so install your dependencies before it, and never drop `--on-miss fail` or add `--local` to the CI replay step.

## Related

- [How Universal Mocker works](/docs/universal-mocker/how-it-works/)
- [Network isolation in replay](/docs/universal-mocker/guides/network-isolation/)
- [Run the replay in CI](/docs/universal-mocker/guides/ci/)
- [VS Code commands and settings](/docs/universal-mocker/vscode/commands-and-settings/): what goes out, and telemetry
- [Responsible disclosure](/docs/security/): how to report a security issue in Keploy
