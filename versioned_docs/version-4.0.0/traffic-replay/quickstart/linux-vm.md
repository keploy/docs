---
id: linux-vm
title: Linux VM / EC2 quickstart
sidebar_label: Linux VM / EC2
pagination_label: Linux VM / EC2 quickstart
pagination_next: traffic-replay/connect-cluster/linux-vm
description: Install Keploy on one or two Linux VMs or EC2 instances without Kubernetes using keploy vm install, record live HTTP, TLS/HTTPS, PostgreSQL, MySQL, MongoDB, Redis, and Kafka traffic from a running systemd service, and replay it in a fenced Docker container.
keywords:
  - keploy quickstart
  - linux vm
  - ec2
  - systemd
  - keploy vm install
  - live record and replay
---

import Tabs from "@theme/Tabs";
import TabItem from "@theme/TabItem";

:::caution Replay container privileges
The ephemeral replay container runs the replayed application with elevated host privileges inside a fenced Docker network with outbound egress blocked. Do not run untrusted workloads in the replay container (see [Known limits](#known-limits)).
:::

This quickstart sets up Keploy directly on **one or two Linux VMs or Amazon EC2 instances without Kubernetes**. Using `keploy vm install`, you install the standalone control plane (`keploy-cp`) and capture agent (`keploy-agent`), optionally join a second VM as a dedicated replay runner (`keploy vm install-runner`), record live traffic from an already-running `systemd` service from the Keploy Console, and replay those recorded tests in an isolated Docker container.

Already running Keploy's `k8s-proxy` control plane in Kubernetes? Jump to [If you already run Keploy in Kubernetes](/traffic-replay/connect-cluster/linux-vm/#if-you-already-run-keploy-in-kubernetes) in the full reference guide.

<QuickstartSummary
time="About 15 minutes"
needs={<>One or two <code>linux/amd64</code> Debian 13 or Rocky Linux 9.9 VMs running a <code>systemd</code> application (Go, Java, or .NET), Docker Engine (<code>23.0.11+</code>, <code>25.0.5+</code>, or <code>26.0.0+</code>) on the replay VM (no Docker needed on the application VM in a two-VM setup), and a cluster access key from the Keploy Console.</>}
done={<><code>keploy-cp.service</code> and <code>keploy-agent.service</code> are active on your application VM (and <code>keploy-replay-runner.service</code> on your replay VM), your machines appear in the Keploy Console, a live recording completes, and a fenced replay finishes with a <code>PASSED</code> report and zero outbound egress.</>}
/>

<Steps>

### Check what you need (one or two VMs)

Choose one of two layouts before installing:

- **Two VMs (recommended for production):**
  - **Application VM (VM 1):** Runs your target `systemd` service plus `keploy-cp.service` (standalone control plane) and `keploy-agent.service` (capture agent). **No Docker is needed on VM 1.**
  - **Dedicated replay VM (VM 2):** Runs `keploy-replay-runner.service` and `keploy-replay-helper.socket` alongside Docker Engine so replay compute stays completely off VM 1.
- **One VM (staging or evaluation):** Runs your target `systemd` service, `keploy-cp`, `keploy-agent`, and the replay runner together on a single host using `--with-replay`.

Verify these host prerequisites (the installer checks them and fails closed if any are missing):

- **OS and architecture:** `linux/amd64` on **Debian 13** (kernel `6.12`, AppArmor) or **Rocky Linux 9.9** (kernel `5.14` BPF backport, SELinux `Enforcing`). Default **Amazon Linux 2023 AMIs** and `arm64` hosts are not supported yet; on EC2, launch a Debian 13 or Rocky Linux 9.9 `amd64` AMI. Do not install on Kubernetes nodes.
- **Target application:** One `systemd` unit per target service (for example `my-app.service`) connecting to local databases over TCP (not Unix domain sockets).
- **Replay VM prerequisites (VM 2 in a two-VM setup, or VM 1 with `--with-replay`):**
  - Host kernel `5.11` or newer (kernel `5.10` hosts such as Debian 11 or Amazon Linux 2 are not supported yet for restricted container replay).
  - Docker Engine `23.0.11+`, `25.0.5+`, or `26.0.0+` (including `29+`). Docker `24.x`, versions below `23.0.11`, `25.0.0-25.0.4`, Podman, and rootless Docker are rejected fail-closed.
  - `nftables` (`nft`, preferred) or `iptables`, `kernel.perf_event_paranoid <= 2`, and a non-overlapping Docker replay bridge subnet (default `10.200.0.0/24`, configurable with `--subnet`).
- **Network and Console credentials:**
  - Outbound HTTPS access from VM 1 to `https://api.keploy.io` (or your self-hosted Console URL) and `https://keploy.io/ent/dl/vm/`.
  - In a two-VM setup, TCP reachability from VM 2 to VM 1 on the control-plane port (default `8443`).
  - A **cluster name** and **cluster access key** from **Keploy Console** > **Clusters** > **Connect New Cluster**.

### Download the Linux VM package and verify its checksum

Keploy publishes immutable, versioned Linux VM release sets at **`https://keploy.io/ent/dl/vm/<VERSION>/linux_amd64/`**, with **`https://keploy.io/ent/dl/vm/latest`** pointing to the current release version. Each release directory contains all four binaries (`keploy-agent`, `keploy-cp`, `keploy-replay-runner`, and `keploy-replay-helper`) and a `SHA256SUMS` manifest published last.

Run the following on VM 1 (and on VM 2 in a two-VM setup) to download the `keploy` CLI binary (`keploy-agent`), verify its SHA-256 checksum against `SHA256SUMS`, and install it to `/usr/local/bin/keploy`:

```bash
VER="$(curl -fsSL https://keploy.io/ent/dl/vm/latest | tr -d '[:space:]')" &&
  BASE_URL="https://keploy.io/ent/dl/vm/${VER}/linux_amd64" &&
  TMP="$(mktemp -d)" &&
  trap 'rm -rf "$TMP"' EXIT &&
  curl -fsSL -o "$TMP/keploy-agent" "${BASE_URL}/keploy-agent" &&
  curl -fsSL -o "$TMP/SHA256SUMS" "${BASE_URL}/SHA256SUMS" &&
  (cd "$TMP" && grep '  keploy-agent$' SHA256SUMS | sha256sum -c -) &&
  sudo install -m 0755 "$TMP/keploy-agent" /usr/local/bin/keploy
```

On a fresh install, `keploy vm install` and `keploy vm install-runner` resolve `https://keploy.io/ent/dl/vm/latest` by default (or use a pinned `--version <VER>`), download only the binaries needed for that host from `https://keploy.io/ent/dl/vm/<VER>/linux_amd64/`, and verify every binary against `SHA256SUMS` over HTTPS before replacing anything on disk. For upgrades, pass `--version <VER>` to `/usr/bin/keploy-agent vm upgrade` to download and verify a new release (running `/usr/bin/keploy-agent vm upgrade` without `--version` refreshes tokens without changing binaries).

:::tip Air-gapped or offline VMs
If your VMs do not have direct internet access to `keploy.io/ent/dl/vm/`, download all four binaries (`keploy-agent`, `keploy-cp`, `keploy-replay-runner`, `keploy-replay-helper`) and `SHA256SUMS` from `https://keploy.io/ent/dl/vm/<VER>/linux_amd64/` onto a staging host, verify them with `sha256sum -c SHA256SUMS`, copy that directory to each VM, and pass `--artifacts-dir /path/to/artifacts` to `keploy vm install`, `keploy vm install-runner`, and `keploy vm upgrade`.
:::

### Install Keploy with `keploy vm install`

First, write your cluster access key into a mode-`0600` file on VM 1 so the secret never sits in shell history (after running `sudo tee`, paste your cluster access key, then press Enter and Ctrl-D):

```bash
sudo install -m 0600 /dev/null /tmp/keploy-access.key
sudo tee /tmp/keploy-access.key >/dev/null
```

Now run `keploy vm install` for your chosen layout:

<Tabs groupId="linux-vm-layout">
<TabItem value="two-vm" label="Two VMs (recommended)" default>

Run `keploy vm install` on **VM 1** (the application VM). Replace `my-vm-cluster`, `prod`, `my-app.service`, and `<VM1_PRIVATE_IP>` with your own values (use `--advertise-dns` if VM 2 reaches VM 1 by DNS name instead of IP):

```bash
sudo keploy vm install \
  --access-key-file /tmp/keploy-access.key \
  --cluster-name my-vm-cluster \
  --fleet prod \
  --unit my-app.service \
  --allow-restart \
  --advertise-ip <VM1_PRIVATE_IP>

sudo rm -f /tmp/keploy-access.key
sudo systemctl is-active keploy-cp.service keploy-agent.service
```

What this sets up on VM 1:

- Generates a local control-plane CA, leaf TLS certificate (with `<VM1_PRIVATE_IP>` in SANs), Ed25519 job-signing keypair, and scoped `vm_agent` JWT.
- Installs and starts `keploy-cp.service` (listening on `0.0.0.0:8443` by default, with outbound Keploy Cloud tunnel enabled automatically via `KEPLOY_TUNNEL_ENABLED=true`) and `keploy-agent.service` (running as non-root `User=keploy`, or `User=keploy-agent` if a login user named `keploy` already exists on the host, with six Linux capabilities: `CAP_BPF`, `CAP_PERFMON`, `CAP_NET_ADMIN`, `CAP_SYS_PTRACE`, `CAP_DAC_READ_SEARCH`, and `CAP_KILL`).
- Adds a scoped Polkit rule (`--allow-restart`) allowing `keploy-agent` to perform a confirmed one-time restart of **only** `my-app.service`.
- Prints a single-line join command for VM 2 at the end of the install output.

*(Connecting to a self-hosted Console instead of Keploy Cloud? Add `--self-hosted --api-server-url https://your-console.example.com`. Behind a corporate proxy? Add `--https-proxy` and `--no-proxy`.)*

</TabItem>
<TabItem value="one-vm" label="One VM (staging / evaluation)">

Run `keploy vm install --with-replay` on your single VM (requires Docker Engine installed and running):

```bash
sudo keploy vm install \
  --with-replay \
  --access-key-file /tmp/keploy-access.key \
  --cluster-name my-vm-cluster \
  --fleet staging \
  --unit my-app.service \
  --allow-restart

sudo rm -f /tmp/keploy-access.key
sudo systemctl is-active \
  keploy-cp.service \
  keploy-agent.service \
  keploy-replay-runner.service \
  keploy-replay-helper.socket
```

This installs the standalone control plane (`keploy-cp.service`), capture agent (`keploy-agent.service`), replay runner (`keploy-replay-runner.service`), and socket-activated privilege helper (`keploy-replay-helper.socket`) on the same VM. Skip the next step (joining a second VM) and continue directly to [Understand the one-time app restart](#understand-the-one-time-app-restart).

</TabItem>
</Tabs>

### Join the second VM (two-VM setup only)

If you chose the **Two VMs** layout, join **VM 2** (your dedicated replay VM with Docker Engine) to VM 1's control plane:

1. **Get the join command on VM 1.** Copy the single-line `sudo keploy vm install-runner ...` command printed at the end of `keploy vm install`, or generate a fresh one at any time on VM 1:

```bash
sudo /usr/bin/keploy-agent vm join-command --runner-id vm-runner-01
```

By default, `keploy vm join-command` embeds a scoped `--runner-token` JWT (24-hour default TTL, auto-renewed across a sliding `7`-day maximum-absence window) together with VM 1's CA certificate, CA SHA-256 pin, and Ed25519 job-signing public key. Pass `--use-join-token` to emit a short-lived single-use `--join-token` (`15m` default, `1h` max) instead. Treat the printed command like a password.

2. **Run the printed command on VM 2** (after installing `/usr/local/bin/keploy` on VM 2 with the checksum-verified download command above):

```bash
# Paste and run the exact single-line command printed by VM 1, for example:
sudo keploy vm install-runner \
  --cp-url https://<VM1_PRIVATE_IP>:8443 \
  --cluster-name my-vm-cluster \
  --fleet prod \
  --ca-cert base64:<CA_PEM_B64> \
  --ca-sha256 sha256:<CA_SHA256> \
  --cp-job-sign-pub base64:<JOB_SIGN_PUB_B64> \
  --runner-token <SCOPED_RUNNER_JWT> \
  --runner-id vm-runner-01 \
  --runner-pool remote-vm
```

*(If the default replay Docker subnet `10.200.0.0/24` overlaps your host or VPC routes, append `--subnet <NON_OVERLAPPING_CIDR>`.)*

3. **Verify the replay services on VM 2:**

```bash
sudo systemctl is-active keploy-replay-runner.service keploy-replay-helper.socket
```

### Understand the one-time app restart

When your application was already running before `keploy-agent.service` started, its existing database connection pools (for example `pgxpool`, HikariCP, or long-lived TCP/TLS pools) opened sockets before Keploy's eBPF hooks attached. Prepared statements registered on those older sockets have no recorded prepare metadata until the connection pool reconnects.

Before any recording starts, Keploy runs **preflight** to check:

- `pre_attach_db_sockets`: how many stateful database sockets pre-date `keploy-agent`.
- `stmt_index_covered` and `needs_restart_once`: whether a single restart is needed to cover those sockets.

If `needs_restart_once` is `true`, restart your service **once** after `keploy-agent.service` is running -- either by confirming the restart prompt in the Keploy Console (using the `--allow-restart` Polkit rule you enabled for `--unit`) or manually on VM 1:

```bash
sudo systemctl restart my-app.service
```

After that single restart, preflight flips to **`stmt_index_covered: true`** and **`needs_restart_once: false`**. Keploy never restarts the application a second time while that process stays running on the same boot, and because `keploy-agent` is already running when the app boots, it also captures startup calls made during the first `60` seconds of process startup (up to `16 MiB`).

:::note Keep `keploy-agent.service` running after that restart
Automatic token renewals and `keploy vm upgrade` token refreshes update credentials in place without restarting `keploy-agent.service`. Avoid manually restarting `keploy-agent.service` while pooled database connections are open, or those sockets will become uncovered again until the application reconnects.
:::

### Record live traffic from the Keploy Console

1. Open the **Keploy Console** > **Clusters** and select your Linux VM cluster (`my-vm-cluster`).
2. Open the **Machines** tab to verify that your application VM (and replay VM, in a two-VM setup) show status **Active**. From this tab, org admins can also **Create join token** or **Revoke** a machine.
3. Open the **Services** tab, find your `systemd` unit (`my-app.service`), and click **Start Recording**.
4. Review the automatic preflight check:
   - If preflight flags `needs_restart_once: true`, confirm the one-time restart (or restart the unit manually first and re-open the dialog).
   - Set the recording duration (for example `10` minutes), optional path filters (such as excluding `/healthz` or `/readyz`), PII masking, and **Static dedup**.
   - Enable **Auto-replay** if you want replay to start automatically when recording stops.
5. Click **Start Recording** and send or serve normal live traffic to your application.
6. Monitor live captured test counts under **Active Recordings**. Click **Stop Recording** when you have enough traffic (or let the recording timer finish).

### Replay the recorded tests

- **Automatic replay:** If you enabled **Auto-replay** when starting the recording, Keploy immediately queues a replay job when recording stops.
- **On-demand replay:** Open the **Services** tab, click **Start Replay**, pick the recorded test set, confirm the application port and noise/timing options (such as two-pass noise learning), and start the run.

During replay, `keploy-replay-runner` polls `keploy-cp` outbound over CA-pinned HTTPS, verifies the Ed25519 job signature and application bundle, starts the application inside an ephemeral `--internal` Docker container with outbound network egress blocked, injects any sealed runtime settings from `/etc/keploy-cp/app-env/<app>.settings.json` (`0600`, `keploy-cp:keploy-cp`) only inside the fenced container, and replays every recorded request against the recorded dependency mocks.

*(See [App bundles and sealed replay settings](/traffic-replay/connect-cluster/linux-vm/#3-app-bundles-and-sealed-replay-settings) in the reference guide if your app needs secret environment variables, CLI flags, or read-only secret files during replay.)*

### Read the result

Open the completed test run in the **Keploy Console** to inspect:

- **Overall verdict:** `PASSED` or `FAILED` across all replayed test cases (`summary_card.terminal_state`).
- **Per-test diffs:** Status code, headers, and response body comparisons for every test case, with dynamic noise learned only on the first judged round so real value regressions fail subsequent runs.
- **Static dedup summary:** When static deduplication is enabled, the recording summary shows **Static dedup: X of Y duplicate requests dropped** along with any set-aside cases.
- **Capture health:** Healthy recordings report `capture_status: "ok"`. If encrypted traffic or Unix-socket database connections went uncaptured, Keploy fails closed and surfaces `CAPTURE_DEGRADED` with explicit `capture_warnings` naming the affected ports and counts.
- **Replay notices:** If the kernel stops the replay container for memory, the Console and replay summary report **"The replay ran out of memory (limit 2 GiB)"** with next steps instead of a generic error. If a replayed service's wall clock cannot be frozen (for example a stripped binary or `noexec` path), the replay log and summary explicitly report **"the clock could not be frozen, tokens may be expired"**.

### Upgrade and remove

#### Upgrade in place

`keploy vm upgrade` downloads the requested release from `https://keploy.io/ent/dl/vm/`, verifies `SHA256SUMS` before replacing any binary, preserves all certificates, keys, tokens, and state, and defers service restarts automatically if a recording or replay job is active. Run it on VM 1 (and on VM 2 in a two-VM setup):

```bash
# Upgrade installed VM binaries to the latest VM release from https://keploy.io/ent/dl/vm/:
VER="$(curl -fsSL https://keploy.io/ent/dl/vm/latest | tr -d '[:space:]')"
sudo /usr/bin/keploy-agent vm upgrade --version "${VER}"

# Or pin a specific release version:
sudo /usr/bin/keploy-agent vm upgrade --version 3.11.XX

# Refresh agent/runner tokens without changing binaries:
sudo /usr/bin/keploy-agent vm upgrade
```

*(Using `/usr/bin/keploy-agent` ensures you run the managed binary upgraded in place; pass `--renew-leaf` on VM 1 to re-issue the control-plane server leaf certificate under the preserved CA, or `--artifacts-dir /path/to/artifacts` on air-gapped VMs.)*

#### Remove Keploy

Run `keploy-agent vm uninstall` on VM 2 (if present) and VM 1:

```bash
# Stop, disable, and remove Keploy systemd services and binaries (keeps config and state):
sudo /usr/bin/keploy-agent vm uninstall

# Full cleanup (also removes config, state, logs, Polkit rules, and installer-created users/groups):
sudo /usr/bin/keploy-agent vm uninstall --purge
sudo rm -f /usr/local/bin/keploy
```

*(Add `--force` only if you need to uninstall while an active session check cannot complete.)*

</Steps>

## Scope and known limits

**Supported:**

- `linux/amd64` `systemd` services on Debian 13 (kernel `6.12`, AppArmor) and Rocky Linux 9.9 (kernel `5.14`, SELinux `Enforcing`), validated across Go, Java (`17`/`21`, including JSSE outbound HTTPS and PostgreSQL TLS `verify-ca`), and `.NET` (`8`, including outbound HTTPS and PostgreSQL TLS `VerifyCA`), capturing live HTTP (including TLS/HTTPS), PostgreSQL (plaintext and TLS), MySQL (plaintext and TLS, with mid-stream resync for uncompressed text queries and post-attach prepared statements), passive driver-bootstrap handshakes for MongoDB (SCRAM SASL), Redis, and Kafka, startup calls within the first `60` seconds of process start time (up to `16 MiB`, when `keploy-agent` is already running), and replay DNS routing.
- Standalone control plane (`keploy-cp`) installed via `keploy vm install` with CA-pinned HTTPS, automatic Keploy Cloud tunnel (`KEPLOY_TUNNEL_ENABLED=true`), scoped `vm_agent` and `replay_runner` JWTs with automatic refresh across a sliding `7`-day maximum-absence window, Console machine revocation (`401 VM_MACHINE_REVOKED`), Ed25519 job signing, PII masking, static deduplication (`static_dedup`), and app-bundle replay with sealed `/etc/keploy-cp/app-env/<app>.settings.json`.
- Replay shims and host safety: eBPF trampoline crash protection, PostgreSQL SCRAM `channel_binding=require` shim, OpenSSL certificate pin-bypass shim, non-Go `LD_PRELOAD` clock-freeze shim (dynamically linked non-Go processes on exec-capable job directories), and Go wall-clock freezing (patching a private copy of the Go binary for the replay, leaving the installed binary unchanged, for Go binaries that systemd starts directly, or through a simple start script whose last line is `exec /absolute/path/to/app` with no conditions, sourced files, or variables in that path; with any other script the app runs unchanged on the real clock, and the report says so).
- Two-VM (recommended, no Docker on VM 1) and single-VM (`--with-replay`, staging only) fenced Docker replay with outbound network isolation and stacked content-hashed AppArmor profiles on AppArmor hosts.

### Known limits

- **Code paths and dynamic dedup are Kubernetes-only for now:** Linux VM mode currently provides **static dedup** (request-signature deduplication) only. Coverage-guided **dynamic dedup** and **code paths** (Go `-cover` coverage upload) are available only in the Kubernetes version for now.
- **Elevated replay container privileges:** The ephemeral replay container runs with `--user 0:0`, five Linux capabilities (`CAP_BPF`, `CAP_PERFMON`, `CAP_NET_ADMIN`, `CAP_SYS_PTRACE`, `CAP_DAC_READ_SEARCH`), `--cgroupns=host`, read-write `/sys/fs/cgroup`, `/sys/fs/bpf`, `/sys/kernel/debug`, and `/sys/kernel/tracing`, `--security-opt label=disable`, and `--security-opt seccomp=unconfined`. On AppArmor hosts (Debian 13) it runs under the enforced stacked profiles `keploy-vm-fenced-replay-<hash>` and `keploy-vm-fenced-replay-app-<hash>`; on Rocky Linux it runs without AppArmor. Do not run untrusted workloads in the replay container.
- **Host kernel `5.10` for replay in a restricted container:** Replay requires host kernel `5.11` or newer (kernel `5.10` hosts such as Debian 11 or Amazon Linux 2 currently cannot raise `RLIMIT_MEMLOCK` without `CAP_SYS_RESOURCE`).
- **Keploy CA on VM 1:** To capture TLS traffic, `keploy-agent` adds a Keploy CA certificate to VM 1's system trust store; `sudo /usr/bin/keploy-agent vm uninstall --purge` removes it.
- **No manual `keploy-agent` restart with open pooled DB connections:** Manually restarting `keploy-agent.service` while pooled database sockets stay open leaves those sockets uncovered (`409 RESTART_ALREADY_CONSUMED_UNCOVERED`) until the application reconnects. Automatic token refreshes and `/usr/bin/keploy-agent vm upgrade` token refreshes are safe.
- **Database resync, startup-call window, and clock-freeze boundaries:** MySQL pre-attach `COM_STMT_EXECUTE` and compressed connections (`CLIENT_COMPRESS`) fail closed with `CAPTURE_DEGRADED` until reconnect/restart; MongoDB (SCRAM SASL), Redis, and Kafka capture passive driver-bootstrap handshakes rather than arbitrary mid-stream resync; startup-call capture covers the first `60` seconds (up to `16 MiB`) only when `keploy-agent` is already running; the `LD_PRELOAD` clock-freeze shim applies to dynamically linked non-Go child processes; and Go wall-clock freezing patches a private copy of unstripped Go binaries that systemd starts directly, or through a simple start script whose last line is `exec /absolute/path/to/app` with no conditions, sourced files, or variables in that path (with any other script, or when a binary cannot be frozen, the app runs unchanged on the real clock and the replay log and summary report `"the clock could not be frozen, tokens may be expired"` instead of failing silently).
- **App-owned config files with strong secrets:** Keploy never edits application-owned config files when building app bundles; strong secrets found in app-owned config files fail closed (naming the file and flag) until moved to environment variables, CLI flags, or sealed external secret files.
- **Single control plane and concurrent same-VM replays:** Standalone `keploy-cp` (and in-cluster `k8s-proxy` with `vmTarget.enabled=true`) runs as a single control plane; running more than one same-VM replay simultaneously on a single host is untested.
- **Unsupported platforms and targets:** Default Amazon Linux 2023 AMIs, Amazon Linux 2 (kernel `4.14`), RHEL/Rocky/Alma 8 (kernel `4.18`), Docker and Docker Compose targets, AWS ECS, Google Cloud Run, Windows and macOS VMs, `arm64` hosts, Podman, rootless Docker, non-`systemd` process managers (`pm2`, `supervisord`, `nohup`, `cron`), and Unix domain sockets for local databases.

See the full [Linux VM live record and replay reference](/traffic-replay/connect-cluster/linux-vm/) for detailed configuration, Kubernetes control-plane instructions, and the troubleshooting table.

## Next steps

<CardGrid cols={2}>
  <Card title="Linux VM reference & troubleshooting" href="/traffic-replay/connect-cluster/linux-vm/">
    Full standalone reference, sealed replay settings, Kubernetes control-plane setup, and error-code troubleshooting.
  </Card>
  <Card title="Self-hosted install" href="/traffic-replay/connect-cluster/self-hosted/">
    Connect Keploy to your own metadata database, object storage, and self-hosted Console.
  </Card>
  <Card title="Kubernetes quickstart" href="/traffic-replay/quickstart/kubernetes/">
    Record live traffic from Kubernetes deployments with code paths and dynamic dedup.
  </Card>
  <Card title="Local quickstart" href="/traffic-replay/quickstart/local/">
    Record and replay an app directly on Linux, macOS, or Windows without a control plane.
  </Card>
</CardGrid>
