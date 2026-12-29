---
id: linux-vm
title: Linux VM live record and replay
sidebar_label: Linux VM
pagination_label: Linux VM live record and replay
description: "Install Keploy on one or two Linux VMs without Kubernetes using keploy vm install (or connect VMs to an existing Kubernetes k8s-proxy control plane), record live HTTP, TLS/HTTPS, PostgreSQL, MySQL, MongoDB, Redis, and Kafka traffic from a systemd service, and replay it in a fenced Docker container."
keywords:
  - linux vm
  - systemd
  - keploy vm install
  - live record and replay
  - k8s-proxy
  - self-hosted
---

:::caution Replay container privileges
The ephemeral replay container runs the replayed application with elevated host privileges inside a fenced Docker network with outbound egress blocked. Do not run untrusted workloads in the replay container (see [Known limits](#known-limits)).
:::

Linux VM live record and replay lets you record live traffic from an already-running `systemd` service on a Linux VM and replay those recorded tests in a fenced Docker container.

- **No Kubernetes required (default):** Use `keploy vm install` to deploy the standalone control plane (`keploy-cp`) and capture agent (`keploy-agent`) directly on your Linux VM, optionally join a dedicated second replay VM (`keploy vm install-runner`), and drive recording and replay from the Keploy Console.
- **Existing Kubernetes deployment:** If you already run Keploy's `k8s-proxy` Helm chart in Kubernetes, see [If you already run Keploy in Kubernetes](#if-you-already-run-keploy-in-kubernetes) below.

## What it does

- **Record a running `systemd` service on a Linux VM (VM 1):** `keploy-agent.service` runs as non-root `User=keploy` (automatically falling back to `User=keploy-agent` if a login user named `keploy` already exists on the host) and attaches eBPF hooks (plus the packaged JSSE agent drop-in for JVM services) with eBPF trampoline crash protection to your target `systemd` unit. It captures live HTTP, TLS/HTTPS, PostgreSQL (plaintext and TLS), MySQL (plaintext and TLS), MongoDB, Redis, and Kafka traffic from Go, Java, and `.NET` services. When `keploy-agent` is already running before the service starts, it also captures startup calls made within the first `60` seconds of real process start time (up to `16 MiB`). It applies PII masking, Vault/OAuth and Kubernetes Secret protection, and static deduplication, and streams test cases and mocks over CA-pinned HTTPS to your control plane. If any encrypted calls go uncaptured, the summary reports `CAPTURE_DEGRADED` with `capture_warnings: ["tls_capture_missed"]` instead of silently reporting `ok`.
- **Two-VM replay (recommended, no Docker on VM 1):** A dedicated replay VM (VM 2) runs `keploy-replay-runner.service` and `keploy-replay-helper.socket` with outbound-only polling, executes recorded tests inside a fenced `--internal` Docker container with outbound egress blocked, verifies the Ed25519 job signature and binary/bundle integrity, and uploads verdicts back to the control plane.
- **Single-VM replay (`--with-replay`, staging or evaluation):** Runs `keploy-replay-runner` and `keploy-replay-helper` alongside the live `systemd` service on VM 1 inside an ephemeral `--internal` container over container loopback with zero `-p` host port bindings, leaving the live service process and listening port untouched.
- **Detect real regressions:** The control plane learns dynamic noise only on a test case's first judged round (with an optional confirmation pass). Once judged, subsequent runs fail on real value regressions.

## Where the Linux VM packages come from

Keploy publishes immutable, versioned Linux VM release sets at:

- **Latest version pointer:** `https://keploy.io/ent/dl/vm/latest` (plain text release version, for example `3.11.XX`).
- **Release directory:** `https://keploy.io/ent/dl/vm/<VERSION>/linux_amd64/` containing all four binaries (`keploy-agent`, `keploy-cp`, `keploy-replay-runner`, and `keploy-replay-helper`) and a `SHA256SUMS` manifest (published last).

To bootstrap the `keploy` CLI (`keploy-agent`) on a Linux VM with checksum verification:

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

On a fresh install, `keploy vm install` and `keploy vm install-runner` resolve `https://keploy.io/ent/dl/vm/latest` by default (or use a pinned `--version <VERSION>`), download only the binaries needed for that host from `https://keploy.io/ent/dl/vm/<VERSION>/linux_amd64/`, and verify every file against `SHA256SUMS` over HTTPS before replacing anything on disk. For upgrades, pass `--version <VERSION>` to `/usr/bin/keploy-agent vm upgrade` to download and verify a new release (running `/usr/bin/keploy-agent vm upgrade` without `--version` refreshes tokens without changing binaries). For offline or air-gapped VMs, download all four binaries plus `SHA256SUMS` into a local directory, verify them with `sha256sum -c SHA256SUMS`, and pass `--artifacts-dir /path/to/artifacts`.

## Requirements

The installer, agent, and replay runner check most prerequisites at startup and fail closed if any are missing.

### Application VM (VM 1)

- **OS, architecture, and kernel:** `linux/amd64` on **Debian 13** (kernel `6.12`, AppArmor) or **Rocky Linux 9.9** (kernel `5.14` BPF backport, SELinux `Enforcing`). Do not install on Kubernetes nodes; `keploy-agent.service` refuses hosts running Kubernetes workloads.
- **Target application:** One `systemd` unit per target application, connecting to local databases over TCP (not Unix domain sockets).
- **Scoped restart permission:** Pass `--allow-restart` to `keploy vm install` (or run `sudo /usr/libexec/keploy/keploy-allow-restart-unit <unit>`) so the non-root `keploy` user can perform a confirmed one-time restart of only the allowlisted unit.
- **Outbound HTTPS:** Reachability to `https://api.keploy.io` (or your self-hosted Console URL) and `https://keploy.io/ent/dl/vm/` (unless using `--artifacts-dir`). When installed against Keploy Cloud, `keploy vm install` automatically enables `KEPLOY_TUNNEL_ENABLED=true` in `/etc/keploy-cp/cp.env`.

### Replay VM (VM 2, or VM 1 when using `--with-replay`)

- **Host kernel (restricted replay container):** Linux kernel `5.11` or newer. On kernel `5.10` hosts (for example Debian 11 or Amazon Linux 2), the replay container currently cannot raise `RLIMIT_MEMLOCK` without `CAP_SYS_RESOURCE` and fails preflight/replay; support for kernel `5.10` is planned.
- **Docker Engine floor (CVE-2024-29018):** Docker Engine `23.0.11+`, `25.0.5+`, or `26.0.0+` (including `29+`). Docker `24.x`, versions below `23.0.11`, `25.0.0-25.0.4`, Podman, and rootless Docker are rejected fail-closed.
- **Host firewall and kernel sysctl:** `nftables` (`nft`, preferred) or `iptables` installed, and `kernel.perf_event_paranoid <= 2`.
- **Non-overlapping replay subnet:** The fenced replay Docker bridge CIDR (default `10.200.0.0/24` in `keploy vm install` / `install-runner`, configurable via `--subnet`) must not overlap any host route, existing Docker network, or cloud VPC CIDR.
- **Network reachability (two-VM setup):** TCP access from VM 2 to VM 1's control-plane HTTPS address (default port `8443`). VM 2 pins VM 1's CA certificate by SHA-256; `http://`, `INSECURE_SKIP_VERIFY`, and non-HTTPS redirects are rejected.

## Standalone install without Kubernetes (`keploy vm install`)

### 1. Install on VM 1 (application VM)

Store your cluster access key from **Keploy Console** > **Clusters** > **Connect New Cluster** in a mode-`0600` file (after running `sudo tee`, paste your cluster access key, then press Enter and Ctrl-D), then run `keploy vm install`:

```bash
sudo install -m 0600 /dev/null /tmp/keploy-access.key
sudo tee /tmp/keploy-access.key >/dev/null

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

Key flags supported by `keploy vm install`:

- `--with-replay`: Also install `keploy-replay-runner.service` and `keploy-replay-helper.socket` on VM 1 for a single-VM staging/evaluation setup (requires Docker Engine).
- `--advertise-ip` / `--advertise-dns` / `--listen-addr`: Control-plane HTTPS listen address (default `0.0.0.0:8443`) and SANs advertised to VM 2.
- `--self-hosted --api-server-url <URL>`: Configure standalone `keploy-cp` for a self-hosted Console (`SELF_HOSTED=true`, outbound cloud tunnel disabled).
- `--https-proxy` / `--no-proxy`: Write corporate proxy settings into `/etc/keploy-cp/cp.env` (`127.0.0.1` and `localhost` are always included in `NO_PROXY`).
- `--version <VERSION>` / `--artifacts-dir <DIR>` / `--download-base-url <URL>`: Pin a release version from `https://keploy.io/ent/dl/vm/` or install from a local checksum-verified directory.
- `--use-join-token`: Emit a short-lived single-use `--join-token` (`15m` default, `1h` max) instead of a scoped `--runner-token` JWT in the printed VM 2 join command.

### 2. Join VM 2 (dedicated replay VM)

On VM 1, copy the join command printed at the end of `keploy vm install`, or generate one at any time with:

```bash
sudo /usr/bin/keploy-agent vm join-command --runner-id vm-runner-01
```

Optional `join-command` flags include `--runner-pool remote-vm`, `--cp-url <URL>`, `--ttl <duration>`, `--use-join-token`, `--version <VERSION>`, and `--artifacts-dir <DIR>`.

On VM 2 (after installing `/usr/local/bin/keploy` from `https://keploy.io/ent/dl/vm/` with checksum verification), run the printed single-line `sudo keploy vm install-runner ...` command and verify the services:

```bash
sudo systemctl is-active keploy-replay-runner.service keploy-replay-helper.socket
```

:::tip Automatic token refresh and sliding absence window
Both `keploy-agent` and `keploy-replay-runner` automatically refresh their scoped JWTs in the background at `75%` of TTL (up to `15m` before expiry) and write the renewed token atomically without restarting. Active machines renewing within the sliding maximum-absence window (`KEPLOY_VM_MAX_IDLE_TTL`, default `7` days, falling back to `KEPLOY_VM_JWT_MAX_CHAIN_TTL`) stay logged in indefinitely. If an older replaced token is presented again after a `10`-minute grace window (for example from a cloned VM), the control plane marks the chain forked with a warning in the Console and CLI and caps both sides at `7` days from the original issue time (`401 REFRESH_CHAIN_EXPIRED`) until an operator revokes the machine (`401 VM_MACHINE_REVOKED`), which immediately cuts off both sides. If a machine stays offline past the absence window (`401 VM_LOGIN_IDLE_EXPIRED` / `REFRESH_CHAIN_EXPIRED`) or is revoked in the Console (`401 VM_MACHINE_REVOKED`, which also ends active streams and reclaims jobs), run `sudo /usr/bin/keploy-agent vm upgrade` on VM 1 (or re-issue a runner join credential for VM 2) without restarting `keploy-agent.service` while pooled DB connections are open.
:::

### 3. App bundles and sealed replay settings

In the standalone `keploy vm install` workflow, you do not need to build or push Docker images manually. When recording a `systemd` unit, Keploy builds an application bundle from the service on VM 1:

- Secret CLI flags are replaced with flag-bound `KEPLOY_ARG_*` placeholders in the bundle metadata.
- Read-only secret files observed at runtime (`BindReadOnlyPaths` including `source:destination`, open file descriptors, and projected service-account mounts) are tracked without embedding secret values in the bundle.
- Keploy never edits application-owned config files; strong secrets detected inside app-owned config files fail closed (naming the file and flag) until moved to environment variables, CLI flags, or sealed external secret files.
- During fenced replay, `keploy-cp` reads sealed operator settings from `/etc/keploy-cp/app-env/<app>.settings.json` (mode `0600`, owned by `keploy-cp:keploy-cp`) and expands `KEPLOY_ARG_*` placeholders and mounted read-only secret files only inside the fenced replay container.

### 4. Preflight, one-time restart, record, and replay

- **Console workflow:** Open **Keploy Console** > **Clusters** > your Linux VM cluster. Use **Machines** to verify enrolled hosts, create join tokens, or revoke machines; use **Services** to run **Start Recording** (which executes preflight automatically and prompts if `needs_restart_once: true`), monitor **Active Recordings**, click **Stop Recording**, and trigger **Start Replay** (or rely on **Auto-replay**).
- **Why one restart may be needed:** If your app opened pooled database connections (such as `pgxpool` or HikariCP) before `keploy-agent.service` started, preflight reports `pre_attach_db_sockets > 0`, `stmt_index_covered: false`, and `needs_restart_once: true`. Confirming the one-time restart (or running `sudo systemctl restart <unit>` once) moves the service under the running agent so preflight flips to **`stmt_index_covered: true`** and **`needs_restart_once: false`**. Keploy never restarts the app a second time while that process stays running on the same boot.
- **CLI preflight helper:** You can also check preflight status from the CLI using an admin user's Keploy API key (`KEPLOY_API_KEY`) or a prior `keploy login` session. Because `/etc/keploy` is mode `0750` (`root:keploy`) on VM 1, read the key silently into `KEPLOY_API_KEY` (so it never enters shell history; paste the key and press Enter) and pass `sudo --preserve-env=KEPLOY_API_KEY` when reading `/etc/keploy/cp-ca.pem` on VM 1 (or pass `--ca-path` to a readable copy of `cp-ca.pem` from another host after `keploy login`):

```bash
read -rs KEPLOY_API_KEY && export KEPLOY_API_KEY
sudo --preserve-env=KEPLOY_API_KEY /usr/bin/keploy-agent vm record preflight \
  --k8s-proxy-url https://<VM1_PRIVATE_IP>:8443 \
  --ca-path /etc/keploy/cp-ca.pem \
  --ca-sha256 sha256:<CA_SHA256> \
  --fleet prod \
  --host "$(hostname)" \
  --unit my-app.service \
  --app-name my-app \
  --app-port 8080
```

### 5. Upgrade and uninstall

Upgrade binaries in place from `https://keploy.io/ent/dl/vm/` while preserving all certificates, keys, tokens, and state (restarts are deferred automatically if a recording or replay job is active):

```bash
# Upgrade to the latest VM release:
VER="$(curl -fsSL https://keploy.io/ent/dl/vm/latest | tr -d '[:space:]')"
sudo /usr/bin/keploy-agent vm upgrade --version "${VER}"

# Upgrade to a specific release version:
sudo /usr/bin/keploy-agent vm upgrade --version 3.11.XX

# Refresh tokens in place without changing binaries:
sudo /usr/bin/keploy-agent vm upgrade

# Also re-issue the control-plane leaf certificate under the preserved CA (VM 1):
sudo /usr/bin/keploy-agent vm upgrade --renew-leaf
```

Stop, disable, and remove services and binaries (run on VM 2 first in a two-VM setup, then VM 1):

```bash
# Remove services and binaries (keep config and state):
sudo /usr/bin/keploy-agent vm uninstall

# Full cleanup (remove config, state, logs, Polkit rules, Keploy CA, and installer-created users/groups):
sudo /usr/bin/keploy-agent vm uninstall --purge
sudo rm -f /usr/local/bin/keploy
```

---

## If you already run Keploy in Kubernetes

If you already run Keploy's `k8s-proxy` Helm chart in a Kubernetes cluster and want to attach Linux VMs to that in-cluster control plane (using preloaded OCI images rather than standalone `keploy-cp`), follow the steps below.

### Control-plane Helm requirements

- **Single replica only:** Deploy `oci://docker.io/keploy/k8s-proxy-chart` (`v3.11.XX+`) with `vmTarget.enabled=true`, `replicaCount=1`, and `autoscaling.enabled=false` (enforced by a Helm template guard because VM session and unit-status state live in memory).
- **Strict RBAC and runner mode:** Configure `proxy.rbacMode=enforce`, `autoReplay.mode=runner`, `webhook.mode=static`, and a real API server (`keploy.apiServerUrl`, `keploy.accessKey`, `keploy.clusterName`).
- **L4 TCP passthrough with CA-pinned TLS:** Expose `k8s-proxy` behind an L4 TCP passthrough LoadBalancer or NodePort so external VMs pin the control-plane CA by SHA-256 (`KEPLOY_K8S_PROXY_CA_SHA256` on the agent; `--ca-cert-sha256` on the runner).
- **Three distinct VM secrets:** Store three distinct 32-byte (64-hex) keys in a Kubernetes Secret under `provenance-key`, `runner-jwt-key`, and `agent-jwt-key` (`KEPLOY_VM_PROVENANCE_KEY`, `KEPLOY_VM_RUNNER_JWT_KEY`, `KEPLOY_VM_AGENT_JWT_KEY`), each different from the others and from the cluster shared token.
- **Feature flag:** Set `KEPLOY_ENABLE_TARGET_LINUX_VM=1` in `/etc/keploy/agent.env` and in the `replay-runner` environment.

### 1. Configure `k8s-proxy` in Kubernetes

Set `OPERATOR_PAT`, `CLUSTER_ACCESS_KEY`, `CLUSTER_NAME`, `CP_URL`, `MONGO_HOST`, `MONGO_PORT`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, and `API_SERVER_URL`, then create the TLS and VM key Secrets and upgrade `k8s-proxy`:

```bash
kubectl create namespace keploy --dry-run=client -o yaml | kubectl apply -f -

CA_SHA256="$(openssl x509 -in tls/ca.pem -outform der | sha256sum | awk '{print $1}')"
CA_B64="$(base64 -w0 tls/ca.pem)"

PROVENANCE_KEY="$(openssl rand -hex 32)"
RUNNER_JWT_KEY="$(openssl rand -hex 32)"
AGENT_JWT_KEY="$(openssl rand -hex 32)"

kubectl -n keploy create secret generic vm-tls \
  --from-file=tls.crt=tls/leaf.pem \
  --from-file=tls.key=tls/leaf.key \
  --from-file=ca.crt=tls/ca.pem \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl -n keploy create secret generic vm-keys \
  --from-literal="provenance-key=${PROVENANCE_KEY}" \
  --from-literal="runner-jwt-key=${RUNNER_JWT_KEY}" \
  --from-literal="agent-jwt-key=${AGENT_JWT_KEY}" \
  --dry-run=client -o yaml | kubectl apply -f -
```

```bash
helm upgrade --install k8s-proxy oci://docker.io/keploy/k8s-proxy-chart \
  --version CHART_VERSION --namespace keploy \
  --set replicaCount=1 \
  --set autoscaling.enabled=false \
  --set selfHosted=true \
  --set externalMongodb.enabled=true \
  --set externalMongodb.host="${MONGO_HOST}" \
  --set externalMongodb.port="${MONGO_PORT}" \
  --set proxy.mongoDb="keploy_vm" \
  --set installMongoDB=false \
  --set installMinIO=false \
  --set mongodb.enabled=false \
  --set minio.enabled=false \
  --set objectStorage.provider=minio \
  --set objectStorage.endpoint="${S3_ENDPOINT}" \
  --set objectStorage.accessKey="${S3_ACCESS_KEY}" \
  --set objectStorage.secretKey="${S3_SECRET_KEY}" \
  --set objectStorage.bucketName="keploy-mocks" \
  --set keploy.apiServerUrl="${API_SERVER_URL}" \
  --set keploy.accessKey="${CLUSTER_ACCESS_KEY}" \
  --set keploy.clusterName="${CLUSTER_NAME}" \
  --set proxy.rbacMode=enforce \
  --set proxy.defaultNodeArch=amd64 \
  --set autoReplay.mode=runner \
  --set webhook.mode=static \
  --set webhook.servingCertSecret=vm-tls \
  --set "webhook.caBundle.value=${CA_B64}" \
  --set vmTarget.enabled=true \
  --set vmTarget.provenanceKeySecret.name=vm-keys \
  --set vmTarget.runnerJwtKeySecret.name=vm-keys \
  --set vmTarget.agentJwtKeySecret.name=vm-keys \
  --set service.type=LoadBalancer \
  --wait --timeout=240s
```

Verify the L4 endpoint:

```bash
curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -X POST "${CP_URL}/relay-auth"

curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  "${CP_URL}/k8s-proxy/vm/sessions"
```

### 2. Enroll `keploy-agent` on the recording VM (VM A)

1. Mint a host- and unit-bound `vm_agent` JWT (`fleet`, `host`, and `unit` required; default TTL `1h`, max `24h`):

```bash
VM_AGENT_JWT="$(curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/agent-token" \
  -d '{
    "sub": "vma-01",
    "fleet": "prod",
    "host": "vma-01",
    "namespace": "vm-prod",
    "deployment": "vm-orders",
    "unit": "vm-orders.service",
    "ttl_seconds": 7200
  }' | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])')"
```

2. Install the agent `.deb` or `.rpm` package (built from `packaging/linux-vm/Makefile` via `make packages`; not included in the four-binary `https://keploy.io/ent/dl/vm/` directory) and allowlist the target unit on VM A:

```bash
# Debian 13:
sudo dpkg -i /tmp/keploy-agent_linux_amd64.deb

# Rocky Linux 9.9 (SELinux Enforcing):
# sudo rpm -Uvh /tmp/keploy-agent_linux_amd64.rpm

sudo /usr/libexec/keploy/keploy-allow-restart-unit vm-orders.service
```

3. Write credentials and `/etc/keploy/agent.env`, then enable `keploy-agent.service`:

```bash
sudo install -d -m 0700 -o keploy -g keploy /var/lib/keploy
sudo install -d -m 0750 -o root -g keploy /etc/keploy
sudo install -m 0644 /tmp/cp-ca.pem /etc/keploy/cp-ca.pem

sudo install -m 0600 -o keploy -g keploy /dev/null /etc/keploy/provenance.key
printf '%s\n' "${PROVENANCE_KEY}" | sudo tee /etc/keploy/provenance.key >/dev/null

sudo install -m 0600 -o keploy -g keploy /dev/null /var/lib/keploy/credentials.json
printf '{"agent_token":"%s"}\n' "${VM_AGENT_JWT}" | sudo tee /var/lib/keploy/credentials.json >/dev/null

sudo tee /etc/keploy/agent.env >/dev/null <<EOF
KEPLOY_ENABLE_TARGET_LINUX_VM=1
KEPLOY_K8S_PROXY_URL=${CP_URL}
KEPLOY_K8S_PROXY_CA_PATH=/etc/keploy/cp-ca.pem
KEPLOY_K8S_PROXY_CA_SHA256=${CA_SHA256}
KEPLOY_VM_PROVENANCE_KEY_FILE=/etc/keploy/provenance.key
KEPLOY_VM_FLEET=prod
KEPLOY_VM_POLL_INTERVAL=1s
EOF
sudo chown root:keploy /etc/keploy/agent.env
sudo chmod 0640 /etc/keploy/agent.env

sudo systemctl daemon-reload
sudo systemctl enable --now keploy-agent.service
sudo systemctl is-active keploy-agent.service
```

To uninstall a package-installed agent and purge its files and Keploy CA:

```bash
# Debian 13:
sudo dpkg -P keploy-agent

# Rocky Linux 9.9:
sudo rpm -e keploy-agent
```

### 3. Record and replay via the in-cluster control plane API

1. **Preflight and start recording:**

```bash
PREFLIGHT_RESP="$(curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/record/preflight" \
  -d '{"fleet":"prod","host":"vma-01","unit":"vm-orders.service","app_name":"vm-orders","app_port":8080}')"
echo "${PREFLIGHT_RESP}"

START_RESP="$(curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/record/start" \
  -d '{
    "fleet": "prod",
    "host": "vma-01",
    "unit": "vm-orders.service",
    "app_name": "vm-orders",
    "app_port": 8080,
    "image": "vm-orders:v1",
    "runner_pool": "remote-vm",
    "replay_mode": "remote-vm",
    "auto_replay": false,
    "two_pass_noise": true,
    "confirm_restart_once": false,
    "never_excuse_headers": ["X-Tenant-Id"],
    "record_config": {"pii_masking": {"enabled": true}, "secret_protection": {"enabled": true}}
  }')"

RECORD_ID="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["record_id"])' "$START_RESP")"
TEST_SET_ID="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["test_set_id"])' "$START_RESP")"
```

If preflight reports `"needs_restart_once": true`, extract `main_pid` from `PREFLIGHT_RESP` and pass `"confirm_restart_once": true` together with `"expected_pre_restart_pid": <main_pid>`.

2. **Stop recording and read `provenance.exe_sha256`:**

```bash
STOP_RESP="$(curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/record/stop" \
  -d "{\"record_id\": \"${RECORD_ID}\", \"auto_replay\": false}")"

PUBLISHED_TS="$(python3 -c 'import json,sys; ids=json.loads(sys.argv[1]).get("test_set_ids") or []; print(ids[0] if ids else "")' "$STOP_RESP")"
[ -n "${PUBLISHED_TS}" ] && TEST_SET_ID="${PUBLISHED_TS}"

SUMMARY_JSON="$(curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  "${CP_URL}/k8s-proxy/vm/summary/${RECORD_ID}")"

RECORDED_EXE_SHA256="$(python3 -c 'import json,sys; print((json.loads(sys.argv[1]).get("provenance") or {}).get("exe_sha256",""))' "$SUMMARY_JSON")"
```

3. **Run `keploy-replay-runner` on the replay VM (VM B for `remote-vm`, or VM A for `same-vm`):**

Download `keploy-replay-runner` and `keploy-agent` from `https://keploy.io/ent/dl/vm/<VERSION>/linux_amd64/` (verifying against `SHA256SUMS`) into `/opt/keploy-runner/`, load the matching OCI image (`docker load -i /tmp/vm-orders-v1.tar`), mint a runner JWT, enqueue the job with pinned `expected_image_digest` and `expected_exe_sha256`, and start the runner (this manual Kubernetes/OCI invocation passes `--docker` directly rather than using the standalone `keploy-replay-helper.socket` managed by `keploy vm install-runner`):

```bash
sudo install -d -m 0755 /opt/keploy-runner
# Place verified keploy-replay-runner, keploy-agent (chmod 0755), and ca.pem (chmod 0644) in /opt/keploy-runner/
sudo docker load -i /tmp/vm-orders-v1.tar

sudo install -m 0600 /dev/null /opt/keploy-runner/runner-token.jwt
curl -fsS --cacert /opt/keploy-runner/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/runner-token" \
  -d '{"runner_id":"vmb-01","runner_pool":"remote-vm","fleet":"prod","ttl_seconds":7200}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])' \
  | sudo tee /opt/keploy-runner/runner-token.jwt >/dev/null

sudo install -m 0600 /dev/null /opt/keploy-runner/api-key.txt
printf '%s\n' "${OPERATOR_PAT}" | sudo tee /opt/keploy-runner/api-key.txt >/dev/null
```

```bash
IMAGE_DIGEST="$(docker image inspect --format '{{.Id}}' vm-orders:v1)"

JOB_ID="$(curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/replay-jobs" \
  -d "{
    \"app_id\": \"vm-prod.vm-orders\",
    \"namespace\": \"vm-prod\",
    \"deployment\": \"vm-orders\",
    \"record_id\": \"${RECORD_ID}\",
    \"test_set_ids\": [\"${TEST_SET_ID}\"],
    \"image\": \"vm-orders:v1\",
    \"expected_image_digest\": \"${IMAGE_DIGEST}\",
    \"expected_exe_sha256\": \"${RECORDED_EXE_SHA256}\",
    \"env\": {\"LISTEN_ADDR\": \"127.0.0.1:8080\", \"INIT_SCHEMA\": \"0\"},
    \"app_port\": 8080,
    \"target_kind\": \"vm\",
    \"runner_pool\": \"remote-vm\",
    \"replay_mode\": \"remote-vm\",
    \"two_pass_noise\": true,
    \"never_excuse_headers\": [\"X-Tenant-Id\"]
  }" | python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])')"
```

```bash
KEPLOY_ENABLE_TARGET_LINUX_VM=1 \
KEPLOY_API_KEY_FILE=/opt/keploy-runner/api-key.txt \
/opt/keploy-runner/keploy-replay-runner \
  --vm-mode \
  --runner-pool=remote-vm \
  --runner-id=vmb-01 \
  --platform-url="${CP_URL}" \
  --runner-token-file=/opt/keploy-runner/runner-token.jwt \
  --cluster-name="${CLUSTER_NAME}" \
  --ca-cert-path=/opt/keploy-runner/ca.pem \
  --ca-cert-sha256="${CA_SHA256}" \
  --docker=/usr/bin/docker \
  --keploy-bin=/opt/keploy-runner/keploy-agent \
  --work-dir=/tmp/modeb-work \
  --poll-interval=1
```

Query `GET ${CP_URL}/replay-jobs/${JOB_ID}` and confirm `summary_card.terminal_state` is `"PASSED"`, `summary_card.exe_binding_verified` is `true`, `summary_card.resolved_image_digest` is populated, and `summary_card.egress_fence_audit` reports zero outbound packets.

---

## What is supported

- `linux/amd64` `systemd` services on Debian 13 (kernel `6.12`, AppArmor) and Rocky Linux 9.9 (kernel `5.14`, SELinux `Enforcing`), validated across Go, Java (`17`/`21`, including JSSE outbound HTTPS and PostgreSQL TLS `verify-ca` via the packaged JSSE agent drop-in), and `.NET` (`8`, including outbound HTTPS and PostgreSQL TLS `VerifyCA`), capturing live HTTP (including TLS/HTTPS), PostgreSQL (plaintext and TLS), MySQL (plaintext and TLS, with mid-stream resync for uncompressed text queries and post-attach prepared statements), passive driver-bootstrap handshakes for MongoDB (SCRAM SASL), Redis, and Kafka, startup calls within the first `60` seconds of a service's real process start time (up to `16 MiB`, when `keploy-agent` is already running), and replay DNS routing.
- Standalone control plane (`keploy-cp`) installed via `keploy vm install` from `https://keploy.io/ent/dl/vm/` with `SHA256SUMS` verification and automatic Keploy Cloud tunnel (`KEPLOY_TUNNEL_ENABLED=true`), or an in-cluster single-replica `k8s-proxy` Helm chart (`oci://docker.io/keploy/k8s-proxy-chart`, `v3.11.XX+`).
- Separate, least-privilege credentials: a host- and unit-bound `vm_agent` JWT, a fleet- and pool-bound `replay_runner` JWT, Ed25519 job signing, and capture provenance HMAC signing. The replay container never sees your API key.
- Fail-closed encrypted-traffic accounting: `keploy-agent` never reports `capture_status: "ok"` when encrypted connections in the target cgroup go uncaptured; missed TLS calls surface as `CAPTURE_DEGRADED` (`capture_warnings: ["tls_capture_missed"]`) naming the missed ports and counts.
- Explicit operator-confirmed **restart-once** per running service instance to cover pre-existing pooled stateful database connections (such as `pgxpool` and HikariCP), persisted SQL statement tracking, and explicit preflight coverage status (`stmt_index_covered: true` and `needs_restart_once: false`).
- Shared PII masking, Vault/OAuth and Kubernetes Secret masking, static deduplication (`static_dedup`), cloud metadata-service stand-ins during replay, and (in the standalone `keploy vm install` app-bundle workflow) unified sealed app settings (`/etc/keploy-cp/app-env/<app>.settings.json`) carrying environment variables, flag-bound `KEPLOY_ARG_*` secret CLI placeholders, and read-only secret files observed at runtime (`BindReadOnlyPaths` including `source:destination`, with non-blocking notices for unused files and dead NFS/FUSE mount guards).
- Replay shims and host safety: eBPF trampoline crash protection, PostgreSQL SCRAM `channel_binding=require` shim, OpenSSL certificate pin-bypass shim, non-Go `LD_PRELOAD` clock-freeze shim (for dynamically linked non-Go child processes on exec-capable job directories), and Go wall-clock freezing (patching a private copy of the Go binary for the replay, leaving the installed binary unchanged, for Go binaries that systemd starts directly, or through a simple start script whose last line is `exec /absolute/path/to/app` with no conditions, sourced files, or variables in that path; with any other script the app runs unchanged on the real clock, and the report says so).
- Automatic post-record replay (`auto_replay`), real regression detection with two-pass control-plane-only noise learning (learned only on a test case's first judged round, with an optional confirmation pass), explicit set-aside test summaries, and full test run and test case reports and diffs in the Keploy Console.
- Two-VM (Mode B) and single-VM (Mode A, staging only) fenced replay with outbound network isolation, stacked content-hashed AppArmor profiles (`keploy-vm-fenced-replay-<hash>` and `keploy-vm-fenced-replay-app-<hash>`) on AppArmor hosts, and automatic background JWT refresh across a sliding `7`-day maximum-absence window (`KEPLOY_VM_MAX_IDLE_TTL`) with Console revocation (`401 VM_MACHINE_REVOKED`, ending active streams and reclaiming jobs).

## Known limits

The following items are known limits of Linux VM live record and replay:

- **Code paths and dynamic dedup are Kubernetes-only for now:** Linux VM mode currently provides **static dedup** (request-signature deduplication) only. Coverage-guided **dynamic dedup** and **code paths** (Go `-cover` coverage upload from live binaries) are available only in the Kubernetes version for now.
- **Elevated replay-runner privileges:** The replay runner executes the application inside the ephemeral replay container with elevated privileges (`--user 0:0`, the five capabilities `CAP_BPF`, `CAP_PERFMON`, `CAP_NET_ADMIN`, `CAP_SYS_PTRACE`, and `CAP_DAC_READ_SEARCH`, `--cgroupns=host`, read-write `/sys/fs/cgroup`, `/sys/fs/bpf`, `/sys/kernel/debug`, and `/sys/kernel/tracing`, `--security-opt label=disable`, and `--security-opt seccomp=unconfined`). On AppArmor-enabled hosts (such as Debian 13), the container runs under the enforced stacked profiles `keploy-vm-fenced-replay-<hash>` (engine) and `keploy-vm-fenced-replay-app-<hash>` (app); on non-AppArmor hosts (such as Rocky Linux), replay runs without AppArmor. Do not run untrusted workloads in the replay container.
- **Host kernel `5.10` for replay in a restricted container:** Linux VM replay in a restricted container requires host kernel `5.11` or newer. On kernel `5.10` hosts (for example Debian 11 or Amazon Linux 2), the replay container currently cannot raise `RLIMIT_MEMLOCK` without `CAP_SYS_RESOURCE` and fails preflight/replay; support for kernel `5.10` is planned.
- **Keploy CA on the recording VM:** To capture TLS traffic, the agent adds a Keploy CA certificate to VM 1's system trust store. Running `sudo /usr/bin/keploy-agent vm uninstall --purge` (or `dpkg -P keploy-agent` / `rpm -e keploy-agent`) removes it.
- **Concurrent same-VM replays:** Running more than one same-VM replay at a time on one VM is untested.
- **Single control plane (no multi-replica HA):** Standalone `keploy-cp` runs as a single instance, and in-cluster `k8s-proxy` keeps VM session, unit-status, and provenance state in memory (`replicaCount > 1` or `autoscaling.enabled=true` is rejected at Helm template time when `vmTarget.enabled=true`).
- **Manual agent restart, crash, or manual package upgrade with open database connections:** After a manual `keploy-agent.service` restart, crash, or manual package upgrade while pooled database connections stay open, pre-existing database connections stay unrecorded and recording is blocked (`409 RESTART_ALREADY_CONSUMED_UNCOVERED`) until the application reconnects. Automatic in-place token refreshes and `/usr/bin/keploy-agent vm upgrade` token refreshes do not trigger this.
- **Live in-place capture of pre-existing pooled connections without a confirmed restart-once:** Pre-attach pooled connections require the one-time confirmed restart for full prepared-statement coverage; without it, pre-attach sockets are reported as degraded rather than silently skipped.
- **Database mid-stream resync and startup-call boundaries:** MySQL mid-stream resync covers uncompressed text queries and post-attach prepared statements (`COM_STMT_PREPARE` + `COM_STMT_EXECUTE`); pre-attach `COM_STMT_EXECUTE` calls and compressed MySQL connections (`CLIENT_COMPRESS`) fail closed with `CAPTURE_DEGRADED` (`pre_attach_connection`) until the app reconnects or restarts. MongoDB (SCRAM SASL), Redis, and Kafka provide passive driver-bootstrap handshake capture rather than arbitrary mid-stream resync of pre-existing stateful sessions. Startup-call capture covers the first `60` seconds of a service's real process start time (up to `16 MiB`) only when `keploy-agent` is already running before the service starts.
- **Clock-freeze scope:** The `LD_PRELOAD` clock-freeze shim applies to dynamically linked non-Go child processes on exec-capable job directories, and Go wall-clock freezing patches a private copy of unstripped Go binaries (leaving the installed binary unchanged) for Go binaries that systemd starts directly, or through a simple start script whose last line is `exec /absolute/path/to/app` with no conditions, sourced files, or variables in that path. With any other script, or when the wall clock cannot be frozen (for example a stripped binary, static musl binary, or `noexec` path), the app runs unchanged on the real clock, and the replay log and summary report `"the clock could not be frozen, tokens may be expired"`.
- **App-owned config files containing strong secrets (standalone app-bundle workflow):** Keploy never rewrites application-owned config files when building an app bundle. Ordinary config values remain untouched with a notice; strong secrets detected inside app-owned config files refuse bundling loudly (naming the file and flag) until moved to environment variables, CLI flags, or sealed external secret files.
- **Multi-round continuous auto-replay:** Auto-noise is learned only on a test case's first judged round (with an optional confirmation pass); multi-round continuous auto-replay is out of scope.
- **Machines offline past the sliding absence window:** Active `keploy-agent` and `keploy-replay-runner` instances stay logged in indefinitely by renewing before the sliding maximum-absence window (`KEPLOY_VM_MAX_IDLE_TTL`, default `7` days). If a machine stays offline past that window (`401 VM_LOGIN_IDLE_EXPIRED` / `REFRESH_CHAIN_EXPIRED`) or is revoked in the Console (`401 VM_MACHINE_REVOKED`), run `sudo /usr/bin/keploy-agent vm upgrade` on VM 1 (or re-enroll VM 2 via `sudo /usr/bin/keploy-agent vm join-command`) to refresh credentials in place.
- **Signed streaming capture and object-storage bodies:** Open chunked `/k8s-proxy/ds/stream` capture streams use `STREAMING-UNSIGNED-PAYLOAD` (in-transit integrity relies on CA-pinned TLS), and S3/MinIO object uploads do not carry signed body digests.
- **Unsupported targets and platforms:** Docker and Docker Compose targets, AWS ECS (EC2 and Fargate), Google Cloud Run, Windows and macOS VMs, `arm64` hosts, RHEL/Rocky/Alma 8 (kernel `4.18`), Amazon Linux 2 (kernel `4.14`), Amazon Linux 2023, Podman, rootless Docker, non-`systemd` process managers (`pm2`, `supervisord`, `nohup`, `cron`, or shared cgroups), Unix domain sockets for local databases (TCP loopback is required; Unix domain sockets emit `CAPTURE_DEGRADED`), and interactive `keploy vm record start` CLI prompts.
- **Scale and attestation boundaries:** Multi-instance VM fleets, multi-replica control planes, Keploy-hosted SaaS replay runners, and hardware TPM or cloud instance attestation.

## Troubleshooting

| Symptom or error | Cause | Resolution |
| --- | --- | --- |
| `keploy vm install` or `upgrade` fails downloading or verifying checksums | Network cannot reach `https://keploy.io/ent/dl/vm/`, or local `--artifacts-dir` is missing a binary or `SHA256SUMS`. | Verify outbound HTTPS to `https://keploy.io/ent/dl/vm/latest` (or configure `--https-proxy`), or pre-download all four binaries plus `SHA256SUMS`, verify with `sha256sum -c SHA256SUMS`, and pass `--artifacts-dir`. |
| `keploy-agent.service` exits immediately on startup | Installed on a Kubernetes node, or missing/invalid CA pin or credentials. | Never install `keploy-agent` on Kubernetes nodes. Check `journalctl -u keploy-agent.service` and confirm `/etc/keploy/agent.env`, `/etc/keploy/cp-ca.pem`, and mode-`0600` `/var/lib/keploy/credentials.json`. |
| `503 tunnel_not_connected` on preflight or start (Keploy Cloud) | Standalone `keploy-cp` has not connected its outbound tunnel to Keploy Cloud. | Verify `KEPLOY_TUNNEL_ENABLED=true` in `/etc/keploy-cp/cp.env` (set automatically for Keploy Cloud by `keploy vm install`), confirm outbound HTTPS connectivity to `api.keploy.io`, and inspect `journalctl -u keploy-cp.service`. |
| `409 UNIT_STATUS_UNKNOWN` on preflight or start | Control plane has not received a unit-status report from the VM agent. | Verify `keploy-agent.service` is active and that `(fleet, host, unit)` matches your agent configuration. |
| `409 RESTART_CONFIRMATION_REQUIRED` or `409 STALE_PRE_RESTART_PID` | Pre-attach database sockets exist and require operator confirmation, or the app PID changed since preflight. | Re-run preflight, review `main_pid` and `pre_attach_db_sockets`, and either confirm the one-time restart in the Console or restart the unit manually (`sudo systemctl restart <unit>`) once. |
| `409 RESTART_NOT_PERMITTED` | Target unit is not allowlisted in Polkit. | Re-run `keploy vm install --allow-restart` or run `sudo /usr/libexec/keploy/keploy-allow-restart-unit <unit>` on VM 1 and retry. |
| `409 RESTART_ALREADY_CONSUMED_UNCOVERED` | `keploy-agent.service` restarted, crashed, or was manually upgraded while pooled database sockets stayed open after the one-time restart was already used. | Restart or reconnect the target application to open fresh covered sockets. For future token refreshes, use `sudo /usr/bin/keploy-agent vm upgrade` or replace `/var/lib/keploy/credentials.json` in place without restarting `keploy-agent.service`. |
| Summary shows `status: "failed"` after restart | The restarted unit failed to become active or ready. | Inspect `restart_receipt.error` and `restart_receipt.journal_excerpt` from the recording summary and fix the service unit; Keploy never auto-retries failed restarts. |
| `401 VM_LOGIN_IDLE_EXPIRED` (`REFRESH_CHAIN_EXPIRED`) or `401 VM_MACHINE_REVOKED` | The machine was offline past the sliding maximum-absence window (`KEPLOY_VM_MAX_IDLE_TTL`, default `7` days), or it was revoked in the Console. | Run `sudo /usr/bin/keploy-agent vm upgrade` on VM 1 (or re-issue a join command via `sudo /usr/bin/keploy-agent vm join-command` for VM 2). In a Kubernetes-hosted setup, mint a fresh JWT and replace `credentials.json` in place without restarting `keploy-agent.service`. |
| `403 Forbidden` on `/k8s-proxy/ds/stream` or `/replay-jobs/*` | Provenance key mismatch, clock skew over `+/-5m`, cross-fleet/cross-host/cross-unit token mismatch, or `--shared-token` passed in VM mode. | Sync host NTP clocks, confirm JWT claims match `(fleet, host, unit)`, and use `--runner-token-file` instead of `--shared-token`. |
| `keploy-replay-runner` fails closed before starting a job | Unsupported Docker version, missing `nftables`/`iptables`, `kernel.perf_event_paranoid > 2`, subnet overlap, missing pinned digest or `exe_sha256` mismatch (Kubernetes/OCI mode), or missing `apparmor_parser` on AppArmor hosts. | Upgrade Docker to `23.0.11+` / `25.0.5+` / `26.0.0+`, install `nftables` or `iptables`, set `kernel.perf_event_paranoid <= 2`, pass a non-overlapping `--subnet`, ensure `apparmor-utils` is installed on AppArmor hosts, and (in OCI mode) verify image digest and `exe_sha256`. |
| Replay on a kernel 5.10 host fails with an `RLIMIT_MEMLOCK` error | Host kernel is below `5.11` (for example Debian 11 or Amazon Linux 2) and the restricted replay container does not grant `CAP_SYS_RESOURCE`. | Run replay on a host with Linux kernel `5.11` or newer (such as Debian 13 or Rocky Linux 9.9). Support for kernel `5.10` is planned. |
| `CAPTURE_DEGRADED` reported on recording summary | Uncaptured TLS connections (`tls_capture_missed`), pre-attach MySQL `COM_STMT_EXECUTE` or compressed MySQL (`pre_attach_connection`), or local database traffic over a Unix domain socket. | Inspect `capture_warnings` in the summary: verify JSSE/TLS attach for missed HTTPS/DB TLS ports, reconnect or run a confirmed restart-once for pre-attach MySQL prepared statements (disable `CLIENT_COMPRESS`), and switch local database connections from Unix domain sockets to TCP loopback. |
| `The replay ran out of memory (limit 2 GiB)` in Console or replay summary | The replay container hit its memory limit and the Linux kernel OOM-killed a process inside it. | Review memory usage of the replayed service and agent, run replay on a dedicated VM with sufficient free RAM, or raise the replay container memory limit before retrying. |
| `the clock could not be frozen, tokens may be expired` in replay log or summary | The replayed binary could not have its wall clock frozen (for example a stripped or unsupported binary, `noexec` path, unreadable executable, or a start script with conditions, sourced files, or variables in its `exec` path); the app runs unchanged on the real clock, and the report says so. | Start an unstripped Go binary directly from systemd or through a simple start script whose last line is `exec /absolute/path/to/app` with no conditions, sourced files, or variables in that path (or use a dynamically linked non-Go binary on an exec-capable directory), or re-record fresh traffic when replaying short-lived tokens. |
| `404` on `/k8s-proxy/vm/*` or Helm template fails (`vmTarget.enabled=true`) | Kubernetes control-plane feature flag missing, or multi-replica / autoscaling enabled. | Set `vmTarget.enabled=true`, `replicaCount=1`, and `autoscaling.enabled=false` in Helm, and `KEPLOY_ENABLE_TARGET_LINUX_VM=1` in `/etc/keploy/agent.env` and the runner environment. |

## Related

- [Linux VM / EC2 quickstart](/traffic-replay/quickstart/linux-vm/) -- step-by-step standalone install without Kubernetes.
- [Self-hosted install](/traffic-replay/connect-cluster/self-hosted/) -- configure Keploy with your own metadata database and object storage.
- [Tunnel or ingress URL](/traffic-replay/connect-cluster/tunnel-or-ingress/) -- expose `k8s-proxy` to external clients.
- [Helm values](/traffic-replay/helm-values/) -- reference for all `k8s-proxy` Helm chart values.
