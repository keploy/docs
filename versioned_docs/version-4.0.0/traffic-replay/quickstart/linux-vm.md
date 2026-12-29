---
id: linux-vm
title: Linux VM / EC2 quickstart
sidebar_label: Linux VM / EC2
pagination_label: Linux VM / EC2 quickstart
pagination_next: traffic-replay/connect-cluster/linux-vm
description: Install keploy-agent as a systemd service on a Linux VM or EC2 instance, record live HTTP, TLS/HTTPS, PostgreSQL, MySQL, MongoDB, Redis, and Kafka traffic from an already-running app, and replay it in a fenced Docker container on a second VM or the same VM.
keywords:
  - keploy quickstart
  - linux vm
  - ec2
  - systemd
  - live record and replay
  - k8s-proxy
---

import Tabs from "@theme/Tabs";
import TabItem from "@theme/TabItem";

:::caution Replay container privileges
Linux VM live record and replay requires `vmTarget.enabled=true` (control plane) and `KEPLOY_ENABLE_TARGET_LINUX_VM=1` (host agent and replay runner). The ephemeral replay container runs the replayed application with elevated host privileges (see [Known limits](#known-limits)).
:::

This quickstart installs `keploy-agent` as a `systemd` service on a Linux VM or Amazon EC2 instance (VM A), records live traffic from an already-running `systemd` service (this walkthrough uses an HTTP and PostgreSQL sample app), and replays the recorded tests inside a fenced Docker container on a second VM (Mode B, recommended) or on the same VM (Mode A, staging only) using the Helm/OCI workflow. For full control-plane Helm configuration, standalone `keploy vm install` app-bundle settings, security boundaries, and troubleshooting, see the full [Linux VM live record and replay](/traffic-replay/connect-cluster/linux-vm/) guide.

<QuickstartSummary
time="About 20 minutes"
needs={<>A single-replica <code>k8s-proxy</code> control plane (<code>v3.11.XX+</code>) deployed with <code>vmTarget.enabled=true</code> over CA-pinned HTTPS, an <code>amd64</code> Debian 13 or Rocky Linux 9.9 VM running a <code>systemd</code> app (Go, Java, or .NET), the Keploy agent package (<code>v3.13.XX+</code>) plus <code>replay-runner</code> and <code>keploy-bin</code>, and Docker Engine (<code>23.0.11+</code>, <code>25.0.5+</code>, or <code>26.0.0+</code>) on the replay VM. See <a href="/docs/traffic-replay/connect-cluster/linux-vm/#configure-the-control-plane">Configure the control plane</a> for Helm setup.</>}
done={<><code>keploy-agent.service</code> is active on VM A, a live recording produces a test set and <code>provenance.exe_sha256</code>, and a fenced replay job completes with <code>summary_card.terminal_state: "PASSED"</code>, <code>exe_binding_verified: true</code>, and <code>egress_fence_audit.postrouting_packets: 0</code>.</>}
/>

<Steps>

### Check prerequisites

The agent and `replay-runner` check most prerequisites on startup and fail closed if any are missing.

- **Control plane (`k8s-proxy` chart `oci://docker.io/keploy/k8s-proxy-chart` `v3.11.XX+`):** Deployed as a **single replica** (`replicaCount=1`, `autoscaling.enabled=false`) with `vmTarget.enabled=true`, `proxy.rbacMode=enforce`, `autoReplay.mode=runner`, `webhook.mode=static`, a real API server, L4 TCP passthrough TLS so VMs pin the CA SHA-256 (`CP_URL`, `tls/ca.pem`, `CA_SHA256`), and three distinct 32-byte (64-hex) keys in a Kubernetes Secret (`provenance-key`, `runner-jwt-key`, `agent-jwt-key`). Follow [Configure the control plane](/traffic-replay/connect-cluster/linux-vm/#configure-the-control-plane) if you have not set this up yet.
- **Keploy agent and CLI (`v3.13.XX+`):** Feature flag `KEPLOY_ENABLE_TARGET_LINUX_VM=1` set in `/etc/keploy/agent.env` and in the `replay-runner` environment. Without it, `/k8s-proxy/vm/*` endpoints return `404` and `replay-runner` refuses to start.
- **Recording VM (VM A, Linux VM or EC2 instance):** `linux/amd64` on **Debian 13** (kernel `6.12`, AppArmor) or **Rocky Linux 9.9** (kernel `5.14` BPF backport, SELinux `Enforcing`). The default **Amazon Linux 2023 AMI is not supported yet**: on EC2, launch a Debian 13 or Rocky Linux 9.9 `amd64` AMI instead. Do not install on Kubernetes nodes. Runs one `systemd` unit per target app (this guide uses `vm-orders.service` on port `8080`) connecting to local databases over TCP (not Unix domain sockets). VM A needs **no Docker** when using Mode B.
- **Replay VM (VM B for Mode B, or VM A for Mode A):** Host kernel `5.11` or newer (kernel `5.10` hosts such as Debian 11 or Amazon Linux 2 are currently unsupported for replay in a restricted container; see [Known limits](#known-limits)), Docker Engine `23.0.11+`, `25.0.5+`, or `26.0.0+` (including `29+`; Docker `24.x`, `<23.0.11`, `25.0.0-25.0.4`, Podman, and rootless Docker are rejected fail-closed), `nftables` (`nft`, preferred) or `iptables`, `kernel.perf_event_paranoid <= 2`, a non-overlapping replay bridge subnet (default `172.31.253.0/24`, configurable via `--vm-subnet`), a preloaded container image whose entrypoint binary matches the recorded `exe_sha256` (Helm/OCI workflow; the standalone `keploy vm install` workflow uses app bundles with sealed `<app>.settings.json`), and `replay-runner` + `keploy-bin` staged in `/opt/keploy-runner/`.

Before running the commands below, set these shell variables on your operator machine:

- `OPERATOR_PAT`: an admin user's Keploy API key (personal access token).
- `CP_URL`: the L4 HTTPS URL of `k8s-proxy` (for example, `https://cp.example.com:8443`).
- `CA_SHA256`: the DER SHA-256 fingerprint of `tls/ca.pem` (`openssl x509 -in tls/ca.pem -outform der | sha256sum | awk '{print $1}'`).
- `PROVENANCE_KEY`: the 64-hex `provenance-key` stored in your control-plane Secret.
- `CLUSTER_NAME`: the cluster name configured on `k8s-proxy`.

### Install the agent service on VM A

`keploy-agent.service` runs as non-root `User=keploy` with five Linux capabilities (`CAP_BPF`, `CAP_PERFMON`, `CAP_NET_ADMIN`, `CAP_SYS_PTRACE`, `CAP_DAC_READ_SEARCH`) and never holds the cluster shared token.

1. **Mint a host- and unit-bound `vm_agent` JWT** from your operator machine (`fleet`, `host`, and `unit` are required; default TTL is `1h`, maximum `24h`, renewed automatically across a sliding `7`-day maximum-absence window):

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

2. **Install the agent package and allowlist the target `systemd` unit on VM A:**

<Tabs groupId="linux-vm-distro">
<TabItem value="debian" label="Debian 13" default>

```bash
sudo dpkg -i /tmp/keploy-agent_linux_amd64.deb

# Authorize User=keploy to restart only the target unit (Polkit verb == "restart"):
sudo /usr/libexec/keploy/keploy-allow-restart-unit vm-orders.service
```

</TabItem>
<TabItem value="rocky" label="Rocky Linux 9.9">

```bash
sudo rpm -Uvh /tmp/keploy-agent_linux_amd64.rpm

# Authorize User=keploy to restart only the target unit (Polkit verb == "restart"):
sudo /usr/libexec/keploy/keploy-allow-restart-unit vm-orders.service
```

</TabItem>
</Tabs>

3. **Copy credentials and the CA certificate from your operator machine to VM A, then write `/etc/keploy/agent.env` and start `keploy-agent.service`:**

   Copy `tls/ca.pem` from your operator machine to `/tmp/cp-ca.pem` on VM A, and export the values from your operator machine (`VM_AGENT_JWT`, `PROVENANCE_KEY`, `CA_SHA256`, and `CP_URL`) in your VM A shell before running:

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

:::tip Automatic token refresh and sliding absence window
`keploy-agent` (`v3.13.XX+`) automatically refreshes its `vm_agent` JWT in the background at `75%` of TTL (up to `15m` before expiry) via `POST ${CP_URL}/k8s-proxy/vm/agent-token/refresh` and atomically writes the new token to `/var/lib/keploy/credentials.json` (`0600`, `keploy:keploy`) before using it, without restarting. Active machines renewing within the sliding maximum-absence window (default `7` days via `KEPLOY_VM_MAX_IDLE_TTL`, falling back to `KEPLOY_VM_JWT_MAX_CHAIN_TTL`) stay logged in indefinitely; once a newer token is seen, older replaced tokens stop renewing after a 10-minute grace window while still working for normal requests until expiry. If a machine stays offline past the absence window (`401 VM_LOGIN_IDLE_EXPIRED` / `REFRESH_CHAIN_EXPIRED`) or is revoked in the Console (`401 VM_MACHINE_REVOKED`, which also ends active streams and reclaims jobs), mint a fresh `vm_agent` JWT and atomically replace `/var/lib/keploy/credentials.json` (`0600`, `keploy:keploy`) in place. **Do not restart `keploy-agent.service`**: the agent hot-reloads `credentials.json` and resumes background refresh without dropping covered database sockets.
:::

### Record an already-running app

Keploy attaches directly to the running `systemd` unit without restarting it when no pre-existing database sockets predate the agent. If the app already holds pooled database connections (such as `pgxpool` or HikariCP) opened before the agent started, Keploy restarts the app **once** per `(boot_id, MainPID)` -- only after your explicit confirmation -- to arm full prepared-statement capture.

1. **Run preflight** to check unit status, current `main_pid`, and whether a one-time restart is needed:

```bash
PREFLIGHT_RESP="$(curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/record/preflight" \
  -d '{"fleet":"prod","host":"vma-01","unit":"vm-orders.service","app_name":"vm-orders","app_port":8080}')"
echo "${PREFLIGHT_RESP}"
```

Inspect `stmt_index_covered`, `needs_restart_once`, `main_pid`, `pre_attach_db_sockets`, `estimated_downtime_seconds`, and `blocked_reason`. `stmt_index_covered: true` with `needs_restart_once: false` confirms pre-existing stateful database sockets are covered and ready to record.

2. **Start recording** (defaults to `"confirm_restart_once": false` so copy-pasting never restarts a pooled app unreviewed):

```bash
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

If preflight reports `"needs_restart_once": true` and you have reviewed `pre_attach_db_sockets` and `estimated_downtime_seconds`, extract `main_pid` from `PREFLIGHT_RESP` and pass **both** `"confirm_restart_once": true` and `"expected_pre_restart_pid"` so the control plane enforces the PID-staleness guard (`409 STALE_PRE_RESTART_PID` if the unit restarted in between):

```bash
MAIN_PID="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["main_pid"])' "$PREFLIGHT_RESP")"

START_RESP="$(curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/record/start" \
  -d "{
    \"fleet\": \"prod\",
    \"host\": \"vma-01\",
    \"unit\": \"vm-orders.service\",
    \"app_name\": \"vm-orders\",
    \"app_port\": 8080,
    \"image\": \"vm-orders:v1\",
    \"runner_pool\": \"remote-vm\",
    \"replay_mode\": \"remote-vm\",
    \"auto_replay\": false,
    \"two_pass_noise\": true,
    \"confirm_restart_once\": true,
    \"expected_pre_restart_pid\": ${MAIN_PID},
    \"never_excuse_headers\": [\"X-Tenant-Id\"],
    \"record_config\": {\"pii_masking\": {\"enabled\": true}, \"secret_protection\": {\"enabled\": true}}
  }")"

RECORD_ID="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["record_id"])' "$START_RESP")"
TEST_SET_ID="$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["test_set_id"])' "$START_RESP")"
```

3. **Send or serve live traffic** to `vm-orders.service` on VM A, then **stop recording** and read `provenance.exe_sha256` from the summary for replay verification:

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

### Replay recorded tests

Every Linux VM replay job verifies both a pinned container image digest (`expected_image_digest` or `<repo>@sha256:...`) and `expected_exe_sha256` before starting the container, and runs inside a fenced `--internal` Docker container with outbound egress blocked. `replay-runner` rejects `--shared-token` in VM mode and automatically refreshes its `replay_runner` JWT in the background at `75%` of TTL across the sliding `7`-day maximum-absence window (staying logged in indefinitely while active).

Choose **Mode B (second VM, recommended)** to keep Docker and replay compute off VM A, or **Mode A (same VM, staging only)** to replay alongside the live `systemd` service on VM A.

<Tabs groupId="vm-replay-mode">
<TabItem value="mode-b" label="Second VM (Mode B, recommended)" default>

1. **Copy the CA certificate and operator variables to VM B, then stage runner binaries, preload the container image, and mint a `remote-vm` runner JWT:**

   Copy `tls/ca.pem` from your operator machine to `/opt/keploy-runner/ca.pem` on VM B (keep a copy at `tls/ca.pem` or pass `--cacert /opt/keploy-runner/ca.pem`), and export `OPERATOR_PAT`, `CP_URL`, `CA_SHA256`, and `CLUSTER_NAME` in your VM B shell before running:

```bash
sudo install -d -m 0755 /opt/keploy-runner
# Copy replay-runner and keploy-bin into /opt/keploy-runner/ (chmod 0755)
# Copy tls/ca.pem from your operator machine to /opt/keploy-runner/ca.pem (chmod 0644)

# Preload the operator-supplied container image matching VM A's recorded exe_sha256:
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

2. **Enqueue a `remote-vm` replay job** (replace `LISTEN_ADDR` and `INIT_SCHEMA` in `env` with your own application's environment variables):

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

3. **Run `replay-runner` on VM B:**

```bash
KEPLOY_ENABLE_TARGET_LINUX_VM=1 \
KEPLOY_API_KEY_FILE=/opt/keploy-runner/api-key.txt \
/opt/keploy-runner/replay-runner \
  --vm-mode \
  --runner-pool=remote-vm \
  --runner-id=vmb-01 \
  --platform-url="${CP_URL}" \
  --runner-token-file=/opt/keploy-runner/runner-token.jwt \
  --cluster-name="${CLUSTER_NAME}" \
  --ca-cert-path=/opt/keploy-runner/ca.pem \
  --ca-cert-sha256="${CA_SHA256}" \
  --docker=/usr/bin/docker \
  --keploy-bin=/opt/keploy-runner/keploy-bin \
  --work-dir=/tmp/modeb-work \
  --poll-interval=1
```

</TabItem>
<TabItem value="mode-a" label="Same VM (Mode A, staging only)">

Mode A runs replay on VM A while the live `systemd` service keeps serving. It requires a supported Docker Engine, spare CPU and memory on VM A, the preloaded container image, and staged `replay-runner` and `keploy-bin` binaries. Keploy executes inside an ephemeral `--internal` container over container loopback with zero `-p` host port bindings, leaving the live service's `MainPID` and listening port untouched.

1. **Stage runner binaries, preload the container image, and mint a `same-vm` runner JWT on VM A** (export `OPERATOR_PAT` and `CLUSTER_NAME` alongside `CP_URL` and `CA_SHA256`, and copy `/etc/keploy/cp-ca.pem` to `/opt/keploy-runner/ca.pem`):

```bash
sudo install -d -m 0755 /opt/keploy-runner
# Copy replay-runner and keploy-bin into /opt/keploy-runner/ (chmod 0755)
sudo install -m 0644 /etc/keploy/cp-ca.pem /opt/keploy-runner/ca.pem

sudo docker load -i /tmp/vm-orders-v1.tar

sudo install -m 0600 /dev/null /opt/keploy-runner/runner-token.jwt
curl -fsS --cacert /opt/keploy-runner/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/runner-token" \
  -d '{"runner_id":"vma-01","runner_pool":"same-vm","fleet":"prod","ttl_seconds":7200}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])' \
  | sudo tee /opt/keploy-runner/runner-token.jwt >/dev/null

sudo install -m 0600 /dev/null /opt/keploy-runner/api-key.txt
printf '%s\n' "${OPERATOR_PAT}" | sudo tee /opt/keploy-runner/api-key.txt >/dev/null
```

2. **Enqueue a `same-vm` replay job** with pinned `expected_image_digest` and `expected_exe_sha256`:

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
    \"runner_pool\": \"same-vm\",
    \"replay_mode\": \"same-vm\",
    \"two_pass_noise\": true,
    \"never_excuse_headers\": [\"X-Tenant-Id\"]
  }" | python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])')"
```

3. **Run `replay-runner` on VM A:**

```bash
KEPLOY_ENABLE_TARGET_LINUX_VM=1 \
KEPLOY_API_KEY_FILE=/opt/keploy-runner/api-key.txt \
/opt/keploy-runner/replay-runner \
  --vm-mode \
  --runner-pool=same-vm \
  --runner-id=vma-01 \
  --platform-url="${CP_URL}" \
  --runner-token-file=/opt/keploy-runner/runner-token.jwt \
  --cluster-name="${CLUSTER_NAME}" \
  --ca-cert-path=/opt/keploy-runner/ca.pem \
  --ca-cert-sha256="${CA_SHA256}" \
  --docker=/usr/bin/docker \
  --keploy-bin=/opt/keploy-runner/keploy-bin \
  --work-dir=/tmp/modea-work \
  --poll-interval=1
```

</TabItem>
</Tabs>

### Verify the replay verdict

Query the completed job on the control plane:

```bash
curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  "${CP_URL}/replay-jobs/${JOB_ID}"
```

Confirm that `summary_card.terminal_state` is `"PASSED"`, `summary_card.exe_binding_verified` is `true`, `summary_card.resolved_image_digest` is populated, and `summary_card.egress_fence_audit.postrouting_packets` is `0`.

</Steps>

## Scope and known limits

**Supported:**

- `linux/amd64` `systemd` services on Debian 13 (kernel `6.12`, AppArmor) and Rocky Linux 9.9 (kernel `5.14`, SELinux `Enforcing`), validated across Go, Java (`17`/`21` with JSSE outbound HTTPS and PostgreSQL TLS `verify-ca`), and `.NET` (`8` with outbound HTTPS and PostgreSQL TLS `VerifyCA`), capturing live HTTP (including TLS/HTTPS), PostgreSQL (plaintext and TLS), MySQL (plaintext and TLS, with mid-stream resync for uncompressed text queries and post-attach prepared statements), passive driver-bootstrap handshakes for MongoDB (SCRAM SASL), Redis, and Kafka, startup calls within the first `60` seconds of a service's real process start time (up to `16 MiB`, when `keploy-agent` is already running), and replay DNS routing.
- Single-replica in-cluster or standalone `k8s-proxy` (`v3.11.XX+`) over CA-pinned HTTPS (with automatic `KEPLOY_TUNNEL_ENABLED=true` when installed against Keploy Cloud via `keploy vm install`), scoped `vm_agent` and `replay_runner` JWTs, provenance HMAC signing, fail-closed TLS coverage reporting (`CAPTURE_DEGRADED` on missed encrypted calls), shared PII masking, Vault/OAuth and Kubernetes Secret protection, static deduplication, and (in the standalone `keploy vm install` app-bundle workflow) unified sealed app settings (`/etc/keploy-cp/app-env/<app>.settings.json` with `KEPLOY_ARG_*` CLI placeholders and read-only secret files).
- Replay shims and host safety: eBPF trampoline crash protection, PostgreSQL SCRAM `channel_binding=require` shim, OpenSSL certificate pin-bypass shim, and non-Go `LD_PRELOAD` clock-freeze shim (for dynamically linked non-Go child processes on exec-capable job directories; not Go or static binaries).
- Operator-confirmed **restart-once** per `(boot_id, MainPID)` to cover pre-existing pooled stateful database connections (`stmt_index_covered: true` and `needs_restart_once: false`), automatic post-record replay (`auto_replay`), two-pass control-plane-only noise learning, set-aside test reporting, and full reports and diffs in the Keploy Console.
- Fenced Mode B (second VM) and Mode A (same VM, staging only) container replay with outbound network isolation, stacked content-hashed AppArmor profiles (`keploy-vm-fenced-replay-<hash>` and `keploy-vm-fenced-replay-app-<hash>`), pinned image digest and `exe_sha256` verification (Helm/OCI workflow), and automatic background `vm_agent` and `replay_runner` JWT refresh across a sliding `7`-day maximum-absence window (`KEPLOY_VM_MAX_IDLE_TTL`) with Console revocation (`401 VM_MACHINE_REVOKED`, ending active streams and reclaiming jobs).

### Known limits

- **Elevated replay-runner container privileges:** The ephemeral replay container runs with `--user 0:0`, five Linux capabilities (`CAP_BPF`, `CAP_PERFMON`, `CAP_NET_ADMIN`, `CAP_SYS_PTRACE`, `CAP_DAC_READ_SEARCH`), `--cgroupns=host`, read-write `/sys/fs/cgroup`, `/sys/fs/bpf`, `/sys/kernel/debug`, and `/sys/kernel/tracing`, `--security-opt label=disable`, and `--security-opt seccomp=unconfined`. On AppArmor hosts (Debian 13) it runs under the enforced stacked profiles `keploy-vm-fenced-replay-<hash>` (engine) and `keploy-vm-fenced-replay-app-<hash>` (app); on non-AppArmor hosts (Rocky Linux) it runs without AppArmor. Do not run untrusted workloads in the replay container.
- **Host kernel `5.10` for replay in a restricted container:** Linux VM replay in a restricted container requires host kernel `5.11` or newer. On kernel `5.10` hosts (for example Debian 11 or Amazon Linux 2), the replay container currently cannot raise `RLIMIT_MEMLOCK` without `CAP_SYS_RESOURCE` and fails preflight/replay; support for kernel `5.10` is planned.
- **Keploy CA on VM A:** To capture TLS traffic, `keploy-agent` installs a Keploy CA in VM A's system trust store; purging the package (`dpkg -P keploy-agent` or `rpm -e keploy-agent`) removes it.
- **No manual agent restart, crash, or manual package upgrade while pooled connections are open:** Restarting `keploy-agent.service` manually, crashing, or running a manual `dpkg`/`rpm` upgrade while pooled database sockets stay open leaves those sockets uncovered and blocks recording (`409 RESTART_ALREADY_CONSUMED_UNCOVERED`) until the application reconnects. In-place `/var/lib/keploy/credentials.json` token refreshes and automatic deferred self-updates are safe.
- **Database resync, startup-call window, and clock-freeze shim boundaries:** MySQL pre-attach `COM_STMT_EXECUTE` and compressed connections (`CLIENT_COMPRESS`) fail closed with `CAPTURE_DEGRADED` (`pre_attach_connection`) until reconnect/restart; MongoDB (SCRAM SASL), Redis, and Kafka capture passive driver-bootstrap handshakes rather than arbitrary mid-stream resync; startup-call capture covers the first `60` seconds of real process start time (up to `16 MiB`) only when `keploy-agent` is already running; and the non-Go `LD_PRELOAD` clock-freeze shim applies only to dynamically linked non-Go processes on exec-capable job directories.
- **App-owned config files with strong secrets (standalone app-bundle workflow):** Keploy never edits application-owned config files when building bundles; strong secrets found in app-owned files fail closed (naming the file and flag) until moved to environment variables, CLI flags, or sealed external secret files.
- **Single-replica control plane only:** VM session, unit-status, and provenance state live in memory (`replicaCount > 1` and `autoscaling.enabled=true` are blocked at Helm template time).
- **Concurrent Mode A replays:** Running more than one same-VM replay at a time on one VM is untested.
- **Unsupported platforms and targets:** Default Amazon Linux 2023 AMIs, Amazon Linux 2 (kernel `4.14`), RHEL/Rocky/Alma 8 (kernel `4.18`), Docker and Docker Compose, AWS ECS (EC2 and Fargate), Google Cloud Run, Windows and macOS VMs, `arm64` hosts, Podman, rootless Docker, non-`systemd` process managers (`pm2`, `supervisord`, `nohup`, `cron`), Unix domain sockets for local databases, Go `-cover` deduplication, embedded Go binary-patcher inside the replay binary, and interactive `keploy vm record start` CLI prompts.

See [What is supported](/traffic-replay/connect-cluster/linux-vm/#what-is-supported) and [Known limits](/traffic-replay/connect-cluster/linux-vm/#known-limits) in the full reference for every boundary and troubleshooting table.

## Next steps

<CardGrid cols={2}>
  <Card title="Linux VM reference & troubleshooting" href="/traffic-replay/connect-cluster/linux-vm/">
    Full control-plane Helm setup, uninstall steps, known limits, and error-code troubleshooting table.
  </Card>
  <Card title="Self-hosted install" href="/traffic-replay/connect-cluster/self-hosted/">
    Configure <code>k8s-proxy</code> with your own metadata database and object storage.
  </Card>
  <Card title="Kubernetes quickstart" href="/traffic-replay/quickstart/kubernetes/">
    Record live traffic from Kubernetes deployments and replay on every pull request.
  </Card>
  <Card title="Local quickstart" href="/traffic-replay/quickstart/local/">
    Record and replay an app directly on Linux, macOS, or Windows without a control plane.
  </Card>
</CardGrid>
