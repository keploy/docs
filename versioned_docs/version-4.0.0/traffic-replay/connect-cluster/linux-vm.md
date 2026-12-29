---
id: linux-vm
title: Linux VM live record and replay
sidebar_label: Linux VM
pagination_label: Linux VM live record and replay
description: "Record live HTTP, TLS/HTTPS, PostgreSQL, MySQL, MongoDB, Redis, and Kafka traffic from a systemd service on a Linux VM and replay it in a fenced Docker container on the same VM or a second VM."
keywords:
  - linux vm
  - systemd
  - live record and replay
  - k8s-proxy
  - self-hosted
---

:::caution Replay container privileges
Linux VM live record and replay requires `vmTarget.enabled=true` (control plane) and `KEPLOY_ENABLE_TARGET_LINUX_VM=1` (host agent and replay runner). The ephemeral replay container runs the replayed application with elevated host privileges (see [Known limits](#known-limits)).
:::

Linux VM live record and replay lets you record live traffic from an already-running `systemd` service on a Linux VM and replay those recorded tests in an isolated Docker container, managed by an in-cluster Keploy `k8s-proxy` control plane.

## What it does

- **Record a running `systemd` service on a Linux VM (VM A):** The `keploy-agent` service attaches eBPF hooks (and the packaged JSSE agent drop-in for JVM services) with eBPF trampoline crash protection to the target `systemd` unit to capture live HTTP, TLS/HTTPS, PostgreSQL (plaintext and TLS), MySQL (plaintext and TLS), MongoDB, Redis, and Kafka traffic from Go, Java, and `.NET` services. When `keploy-agent` is already running before the service starts, it also captures startup calls made within the first `60` seconds of the service's process start time (up to `16 MiB`). It applies PII masking, Vault/OAuth and Kubernetes Secret protection, and static deduplication, and streams test cases and mocks over CA-pinned HTTPS to your `k8s-proxy` control plane and API server. If any encrypted calls go uncaptured, the summary reports `CAPTURE_DEGRADED` with `capture_warnings: ["tls_capture_missed"]` instead of silently reporting `ok`.
- **Two replay packaging workflows (OCI image vs standalone app bundle):** In the Helm/OCI workflow documented below, you preload a container image matching VM A's recorded `exe_sha256` on the replay VM. In the standalone `keploy vm install` (`keploy-cp`) workflow, Keploy builds an app bundle from the service on VM A, replaces secret CLI flags with flag-bound `KEPLOY_ARG_*` placeholders, and expands those placeholders plus runtime-evidenced read-only secret files (`BindReadOnlyPaths`, open file descriptors, and projected service-account mounts) only inside the fenced replay container from sealed operator settings (`/etc/keploy-cp/app-env/<app>.settings.json`, mode `0600`), never editing your application's own config files.
- **Replay on a second VM (Mode B, recommended):** A dedicated replay VM (VM B) runs `replay-runner` with outbound-only polling, executes the recorded tests inside a fenced Docker container with outbound egress blocked, verifies image digest and binary SHA-256 bindings, and uploads verdicts back to the control plane. VM A needs **no Docker installation**.
- **Replay on the same VM (Mode A, staging only):** `replay-runner` runs on VM A alongside the live `systemd` service inside a fenced container over container loopback with zero host port bindings (`-p`), leaving the live service undisturbed. Requires Docker and spare CPU and memory on VM A.
- **Detect real regressions:** The control plane learns dynamic noise only on a test case's first judged round (with an optional confirmation pass). Once judged, subsequent candidate runs fail on real value regressions.

## Requirements

The agent and `replay-runner` check most of these prerequisites at startup and refuse to run when one is missing.

### Versions and feature flags

- **Control plane (`k8s-proxy` Helm chart, `oci://docker.io/keploy/k8s-proxy-chart`):** `v3.11.XX` or later with `vmTarget.enabled=true` (enables `KEPLOY_ENABLE_TARGET_LINUX_VM=1`).
- **Keploy agent and CLI:** `v3.13.XX` or later with `KEPLOY_ENABLE_TARGET_LINUX_VM=1` set in `/etc/keploy/agent.env` and in the `replay-runner` environment. Without the flag, all VM control-plane endpoints return `404` and the runner refuses to start.

### Control plane

- **Single replica only:** Deploy the `k8s-proxy` Helm chart (`oci://docker.io/keploy/k8s-proxy-chart`) with `replicaCount=1` and `autoscaling.enabled=false` (enforced by a Helm template guard because VM session and unit-status state live in memory).
- **Strict RBAC and runner mode:** Configure `proxy.rbacMode=enforce`, `autoReplay.mode=runner`, `webhook.mode=static`, and a real API server (`keploy.apiServerUrl`, `keploy.accessKey`, `keploy.clusterName`).
- **L4 TCP passthrough with CA-pinned TLS:** Expose `k8s-proxy` behind an L4 TCP passthrough LoadBalancer or NodePort so external VMs pin the control-plane CA by SHA-256 (`KEPLOY_K8S_PROXY_CA_SHA256` on the agent; `--ca-cert-sha256` on the runner). VM mode rejects `http://` URLs, `INSECURE_SKIP_VERIFY`, and non-HTTPS redirects.
- **Three distinct VM secrets:** Three distinct 32-byte (64-hex) keys stored in a Kubernetes Secret under `provenance-key`, `runner-jwt-key`, and `agent-jwt-key` (the chart passes them to `k8s-proxy` as `KEPLOY_VM_PROVENANCE_KEY`, `KEPLOY_VM_RUNNER_JWT_KEY`, and `KEPLOY_VM_AGENT_JWT_KEY`), each different from the others and from the cluster shared token.

### Recording VM (VM A)

- **OS, architecture, and kernel range:** `linux/amd64` on **Debian 13** (kernel `6.12`, AppArmor) or **Rocky Linux 9.9** (kernel `5.14` BPF backport, SELinux `Enforcing`). Do not install `keploy-agent.service` on Kubernetes nodes; startup refuses hosts running Kubernetes workloads.
- **Application layout:** One `systemd` unit per target application, connecting to local databases over TCP (not Unix domain sockets). When using Keploy Cloud (`api.keploy.io`) rather than self-hosted, `keploy vm install` automatically enables `KEPLOY_TUNNEL_ENABLED=true` in `cp.env` (and `keploy vm upgrade` preserves any explicit operator setting).
- **Scoped restart allowlist:** Run `sudo /usr/libexec/keploy/keploy-allow-restart-unit <unit>` so the non-root `keploy` user can perform a confirmed one-time restart of only the allowlisted unit.

### Replay VM (VM B, or VM A for Mode A)

- **Host kernel (restricted replay container):** Linux kernel `5.11` or newer. On kernel `5.10` hosts (for example Debian 11 or Amazon Linux 2), the replay container currently cannot raise `RLIMIT_MEMLOCK` without `CAP_SYS_RESOURCE` and fails preflight/replay; support for kernel `5.10` is planned.
- **Docker Engine floor (CVE-2024-29018):** Docker Engine `23.0.11+`, `25.0.5+`, or `26.0.0+` (including `29+`). Docker `24.x`, versions below `23.0.11`, `25.0.0-25.0.4`, Podman, and rootless Docker are rejected fail-closed.
- **Host firewall and kernel sysctl:** `nftables` (`nft`, preferred) or `iptables` installed, and `kernel.perf_event_paranoid <= 2`.
- **Non-overlapping replay subnet:** The replay bridge CIDR (default `172.31.253.0/24`, configurable via `--vm-subnet`) must not overlap any host route, existing Docker network, or cloud VPC CIDR.
- **Preloaded container image (Helm/OCI workflow) and runner binaries:** For the Helm/OCI workflow below, preload an operator-supplied container image whose entrypoint binary matches the recorded `exe_sha256` from VM A, and stage `replay-runner` and `keploy-bin` under `/opt/keploy-runner/`. (The standalone `keploy vm install` workflow instead builds app bundles with sealed `/etc/keploy-cp/app-env/<app>.settings.json`.)
- **Mode A extra headroom:** Running same-VM replay on VM A requires a supported Docker Engine plus spare CPU and memory headroom alongside the live `systemd` service.

## Configure the control plane

Deploy the `k8s-proxy` Helm chart (`oci://docker.io/keploy/k8s-proxy-chart`, `v3.11.XX+`) with `vmTarget.enabled=true`, `replicaCount=1`, `autoscaling.enabled=false`, operator-managed TLS, and three distinct signing/HMAC keys.

Before running the commands below, set these shell variables:

- `OPERATOR_PAT`: a Keploy API key (personal access token) of an admin user.
- `CLUSTER_ACCESS_KEY` and `CLUSTER_NAME`: the cluster's access key and name from the Keploy Console (**Clusters** > **Connect New Cluster**, **Deployment Type: Self-hosted**).
- `CP_URL`: the HTTPS URL of the L4 LoadBalancer or NodePort exposing `k8s-proxy` (for example, `https://cp.example.com:8443`).
- `MONGO_HOST`, `MONGO_PORT`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, and `API_SERVER_URL`: your metadata database, object storage, and API server settings.

1. **Create the TLS and VM key Secrets in the `keploy` namespace:**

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

2. **Install or upgrade `k8s-proxy`** (replace `CHART_VERSION` with `3.11.XX` or later). If `k8s-proxy` is already installed, add these values to your existing release rather than installing a second one.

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

3. **Verify the L4 endpoint (`CP_URL`):**

```bash
curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -X POST "${CP_URL}/relay-auth"

curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  "${CP_URL}/k8s-proxy/vm/sessions"
```

## Install the agent service

The recording VM runs `keploy-agent.service` as non-root `User=keploy` with five Linux capabilities (`CAP_BPF`, `CAP_PERFMON`, `CAP_NET_ADMIN`, `CAP_SYS_PTRACE`, `CAP_DAC_READ_SEARCH`) and never holds the cluster shared token.

1. **Mint a host- and unit-bound `vm_agent` JWT** from an operator machine (`fleet`, `host`, and `unit` are required; default TTL is `1h`, maximum `24h`, renewed automatically across a sliding `7`-day maximum-absence window):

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

2. **Install the agent package and allowlist the target unit on VM A:**

```bash
# Debian 13:
sudo dpkg -i /tmp/keploy-agent_linux_amd64.deb

# Rocky Linux 9.9 (SELinux Enforcing):
# sudo rpm -Uvh /tmp/keploy-agent_linux_amd64.rpm

# Authorize User=keploy to restart only the target unit (Polkit verb == "restart"):
sudo /usr/libexec/keploy/keploy-allow-restart-unit vm-orders.service
```

3. **Write credentials and `/etc/keploy/agent.env`, then enable `keploy-agent.service`:**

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
`keploy-agent` (`v3.13.XX+`) automatically refreshes its `vm_agent` JWT in the background at `75%` of TTL (up to `15m` before expiry) via `POST ${CP_URL}/k8s-proxy/vm/agent-token/refresh` and atomically writes the new token to `/var/lib/keploy/credentials.json` (`0600`, `keploy:keploy`) before using it, without restarting. Active machines that renew within the sliding maximum-absence window (default `7` days via `KEPLOY_VM_MAX_IDLE_TTL`, falling back to `KEPLOY_VM_JWT_MAX_CHAIN_TTL`) stay logged in indefinitely; once a newer token is seen, older replaced tokens stop renewing after a 10-minute grace window while still working for normal requests until expiry. If a machine stays offline past the absence window (`401 VM_LOGIN_IDLE_EXPIRED` / `REFRESH_CHAIN_EXPIRED`) or is revoked in the Console (`401 VM_MACHINE_REVOKED`, which also ends active streams and reclaims jobs), mint a fresh `vm_agent` JWT and atomically replace `/var/lib/keploy/credentials.json` (`0600`, `keploy:keploy`) in place. **Do not restart `keploy-agent.service`**: the agent hot-reloads `credentials.json` automatically and resumes background refresh without dropping covered database sockets.
:::

To uninstall and purge all agent files, the Keploy CA it added to the system trust store, state directories, and the `keploy` user/group:

```bash
# Debian 13:
sudo dpkg -P keploy-agent

# Rocky Linux 9.9:
sudo rpm -e keploy-agent
```

## Record a running app

Keploy attaches to the running `systemd` unit without restarting it when no pre-existing database sockets predate the agent. If the service already holds pooled database connections (such as `pgxpool` or HikariCP) opened before the agent started, Keploy restarts the application **once** per `(boot_id, MainPID)` -- only after your explicit confirmation -- to arm full prepared-statement capture, and never restarts it a second time on that `(boot_id, MainPID)`.

1. **Run preflight** to check unit status and whether a one-time restart is needed:

```bash
PREFLIGHT_RESP="$(curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/record/preflight" \
  -d '{"fleet":"prod","host":"vma-01","unit":"vm-orders.service","app_name":"vm-orders","app_port":8080}')"
echo "${PREFLIGHT_RESP}"
```

Inspect `stmt_index_covered`, `needs_restart_once`, `main_pid`, `pre_attach_db_sockets`, `estimated_downtime_seconds`, and `blocked_reason`. `pre_attach_db_sockets` counts only stateful database sockets opened before the agent attached; `stmt_index_covered: true` with `needs_restart_once: false` confirms the unit is covered and ready to record without restarting.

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

3. **Serve or send live traffic** to the running service on VM A, then **stop recording** and read the summary to retrieve `provenance.exe_sha256` for replay binding:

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

## Replay recorded tests

Every Linux VM replay job must bind to a pinned container image digest (`expected_image_digest` or a canonical `<repo>@sha256:...` reference) and verify `expected_exe_sha256` before starting the container. `replay-runner` rejects `--shared-token` in VM mode and automatically refreshes its `replay_runner` JWT in the background at `75%` of TTL across the sliding `7`-day maximum-absence window (staying logged in indefinitely while active).

### Replay on a second VM (Mode B, recommended)

Mode B keeps Docker and replay compute completely off VM A.

1. **Stage binaries, preload the app image, and provision credentials on VM B:**

```bash
install -d -m 0755 /opt/keploy-runner
# Copy replay-runner and keploy-bin into /opt/keploy-runner/ (chmod 0755)
# Copy the control-plane CA certificate to /opt/keploy-runner/ca.pem

# Preload the operator-supplied container image matching VM A's recorded exe_sha256:
docker load -i /tmp/vm-orders-v1.tar

install -m 0600 /dev/null /opt/keploy-runner/runner-token.jwt
curl -fsS --cacert tls/ca.pem \
  -H "Authorization: Bearer ${OPERATOR_PAT}" \
  -H "Content-Type: application/json" \
  -X POST "${CP_URL}/k8s-proxy/vm/runner-token" \
  -d '{"runner_id":"vmb-01","runner_pool":"remote-vm","fleet":"prod","ttl_seconds":7200}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])' > /opt/keploy-runner/runner-token.jwt

install -m 0600 /dev/null /opt/keploy-runner/api-key.txt
printf '%s\n' "${OPERATOR_PAT}" > /opt/keploy-runner/api-key.txt
```

2. **Enqueue a `remote-vm` replay job** with a pinned image digest and `expected_exe_sha256` (replace `LISTEN_ADDR` and `INIT_SCHEMA` in `env` with your own application's environment variables; those two belong to the sample app):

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

4. **Check the completed job:** Call `GET ${CP_URL}/replay-jobs/${JOB_ID}` and confirm `summary_card.terminal_state` is `"PASSED"`, `summary_card.exe_binding_verified` is `true`, `summary_card.resolved_image_digest` is populated, and `summary_card.egress_fence_audit.postrouting_packets` is `0`.

### Replay on the same VM (Mode A, staging only)

Mode A runs replay on VM A while the live `systemd` service keeps serving. It requires a supported Docker Engine, spare CPU and memory on VM A, the preloaded application container image, and staged `replay-runner` and `keploy-bin` binaries.

1. Mint a `same-vm` runner JWT (`"runner_pool": "same-vm"`, `"fleet": "prod"`) and store both `runner-token.jwt` and `api-key.txt` at mode `0600` on VM A.
2. Enqueue a job to `POST ${CP_URL}/replay-jobs` with `"target_kind": "vm"`, `"runner_pool": "same-vm"`, `"replay_mode": "same-vm"`, `"expected_image_digest"`, and `"expected_exe_sha256"`.
3. Run `replay-runner --vm-mode --runner-pool=same-vm` with `KEPLOY_ENABLE_TARGET_LINUX_VM=1` and `KEPLOY_API_KEY_FILE`.

Keploy executes inside an ephemeral `--internal` Docker container over container loopback with zero `-p` host port bindings, leaving the live service's `MainPID` and listening port untouched.

## What is supported

- `linux/amd64` `systemd` services on Debian 13 (kernel `6.12`, AppArmor) and Rocky Linux 9.9 (kernel `5.14`, SELinux `Enforcing`), validated across Go, Java (`17`/`21`, including JSSE outbound HTTPS and PostgreSQL TLS `verify-ca` via the packaged JSSE agent drop-in), and `.NET` (`8`, including outbound HTTPS and PostgreSQL TLS `VerifyCA`), capturing live HTTP (including TLS/HTTPS), PostgreSQL (plaintext and TLS), MySQL (plaintext and TLS, with mid-stream resync for uncompressed text queries and post-attach prepared statements), passive driver-bootstrap handshakes for MongoDB (SCRAM SASL), Redis, and Kafka, startup calls within the first `60` seconds of a service's real process start time (up to `16 MiB`, when `keploy-agent` is already running), and replay DNS routing.
- In-cluster control plane using the `k8s-proxy` Helm chart (`oci://docker.io/keploy/k8s-proxy-chart`, `v3.11.XX+`) or standalone `k8s-proxy` (`keploy-cp`) control plane backed by a real API server over CA-pinned HTTPS (with automatic `KEPLOY_TUNNEL_ENABLED=true` when installed against Keploy Cloud via `keploy vm install`).
- Separate, least-privilege credentials: a host- and unit-bound agent token (`vm_agent` JWT), a fleet- and pool-bound runner token (`replay_runner` JWT), and a dedicated signing key for capture provenance. The replay container never sees your API key; the runner adds it on the host.
- Fail-closed encrypted-traffic accounting: `keploy-agent` never reports `capture_status: "ok"` when encrypted connections in the target cgroup go uncaptured; missed TLS calls surface as `CAPTURE_DEGRADED` (`capture_warnings: ["tls_capture_missed"]`) naming the missed ports and counts.
- Explicit operator-confirmed **restart-once** per `(boot_id, MainPID)` to cover pre-existing pooled stateful database connections (such as `pgxpool` and HikariCP), persisted SQL statement tracking, and explicit preflight coverage status (`stmt_index_covered: true` and `needs_restart_once: false`).
- Shared PII masking, Vault/OAuth and Kubernetes Secret masking, static deduplication (`static_dedup`), cloud metadata-service stand-ins during replay, and (in the standalone `keploy vm install` app-bundle workflow) unified sealed app settings (`/etc/keploy-cp/app-env/<app>.settings.json`) carrying environment variables, flag-bound `KEPLOY_ARG_*` secret CLI placeholders, and runtime-evidenced read-only secret files (`BindReadOnlyPaths` including `source:destination`, with non-blocking notices for unused files and dead NFS/FUSE mount guards).
- Replay shims and host safety: eBPF trampoline crash protection, PostgreSQL SCRAM `channel_binding=require` shim, OpenSSL certificate pin-bypass shim, and non-Go `LD_PRELOAD` clock-freeze shim (for dynamically linked non-Go child processes on exec-capable job directories; not Go or static binaries) staged under the AppArmor-permitted shim path inside fenced replay.
- Automatic post-record replay (`auto_replay`), real regression detection with two-pass control-plane-only noise learning (learned only on a test case's first judged round, with an optional confirmation pass), explicit set-aside test summaries, and full test run and test case reports and diffs in the Keploy Console.
- Same-VM (Mode A) and second-VM (Mode B) fenced replay with outbound network isolation (no egress to host, LAN, or metadata services), stacked content-hashed AppArmor profiles (`keploy-vm-fenced-replay-<hash>` for the engine and `keploy-vm-fenced-replay-app-<hash>` for the app) on AppArmor hosts, pinned image digest and binary SHA-256 verification (Helm/OCI workflow), and automatic background `vm_agent` and `replay_runner` JWT refresh across a sliding `7`-day maximum-absence window (`KEPLOY_VM_MAX_IDLE_TTL`) with Console revocation (`401 VM_MACHINE_REVOKED`, ending active streams and reclaiming jobs).

## Known limits

The following items are known limits of Linux VM live record and replay:

- **Elevated replay-runner privileges:** The replay runner executes the application inside the ephemeral replay container with elevated privileges (`--user 0:0`, the five capabilities `CAP_BPF`, `CAP_PERFMON`, `CAP_NET_ADMIN`, `CAP_SYS_PTRACE`, and `CAP_DAC_READ_SEARCH`, `--cgroupns=host`, read-write `/sys/fs/cgroup`, `/sys/fs/bpf`, `/sys/kernel/debug`, and `/sys/kernel/tracing`, `--security-opt label=disable`, and `--security-opt seccomp=unconfined`). On AppArmor-enabled hosts (such as Debian 13), the container runs under the enforced stacked profiles `keploy-vm-fenced-replay-<hash>` (engine) and `keploy-vm-fenced-replay-app-<hash>` (app); on non-AppArmor hosts (such as Rocky Linux), replay runs without AppArmor. Do not run untrusted workloads in the replay container.
- **Host kernel `5.10` for replay in a restricted container:** Linux VM replay in a restricted container requires host kernel `5.11` or newer. On kernel `5.10` hosts (for example Debian 11 or Amazon Linux 2), the replay container currently cannot raise `RLIMIT_MEMLOCK` without `CAP_SYS_RESOURCE` and fails preflight/replay; support for kernel `5.10` is planned.
- **Keploy CA on the recording VM:** To capture TLS traffic, the agent adds a Keploy CA certificate to VM A's system trust store. Purging the package (`dpkg -P` or `rpm -e`) removes it.
- **Concurrent Mode A replays:** Running more than one same-VM replay at a time on one VM is untested.
- **Multi-replica control plane HA:** VM session, unit-status, and provenance state live in memory on a single `k8s-proxy` pod and are not persisted across control-plane restarts. Multi-replica installs (`replicaCount > 1` or `autoscaling.enabled=true`) are rejected at Helm template time when `vmTarget.enabled=true`.
- **Manual agent restart, crash, or manual package upgrade with open database connections:** After a manual agent restart, crash, or manual package upgrade (`dpkg`/`rpm`) while pooled database connections stay open, database connections opened before that restart stay unrecorded and recording is blocked (`409 RESTART_ALREADY_CONSUMED_UNCOVERED`) until the application reconnects. In-place token refreshes and automatic (deferred) self-updates do not trigger this.
- **Live in-place capture of pre-existing pooled connections without a confirmed restart-once:** Pre-attach pooled connections require the one-time confirmed restart for full prepared-statement coverage; without it, pre-attach sockets are reported as degraded rather than silently skipped.
- **Database mid-stream resync and startup-call boundaries:** MySQL mid-stream resync covers uncompressed text queries and post-attach prepared statements (`COM_STMT_PREPARE` + `COM_STMT_EXECUTE`); pre-attach `COM_STMT_EXECUTE` calls and compressed MySQL connections (`CLIENT_COMPRESS`) fail closed with `CAPTURE_DEGRADED` (`pre_attach_connection`) until the app reconnects or restarts. MongoDB (SCRAM SASL), Redis, and Kafka provide passive driver-bootstrap handshake capture rather than arbitrary mid-stream resync of pre-existing stateful sessions. Startup-call capture covers the first `60` seconds of a service's real process start time (up to `16 MiB`) only when `keploy-agent` is already running before the service starts (attaching or restarting the agent in front of a service running longer than `60` seconds captures `0` startup calls until the next service start).
- **Non-Go clock-freeze shim scope:** The `LD_PRELOAD` clock-freeze shim applies only to dynamically linked non-Go child processes on exec-capable job directories; Go binaries and static binaries (such as static musl) are not preloaded.
- **App-owned config files containing strong secrets (standalone app-bundle workflow):** Keploy never rewrites application-owned config files when building an app bundle. Ordinary config values remain untouched with a notice; strong secrets detected inside app-owned config files refuse bundling loudly (naming the file and flag) until moved to environment variables, CLI flags, or sealed external secret files.
- **Unverified or planned CLI flows:** Interactive `keploy vm record start` CLI prompts (use the HTTP control-plane endpoints or Console) and embedded Go binary-patcher inside the replay binary.
- **Multi-round continuous auto-replay:** Auto-noise is learned only on a test case's first judged round (with an optional confirmation pass); multi-round continuous auto-replay is out of scope.
- **Go `-cover` coverage upload from live VM binaries:** Coverage-based deduplication remains Kubernetes-only.
- **Machines offline past the sliding absence window:** Active `keploy-agent` (`v3.13.XX+`) and `replay-runner` instances stay logged in indefinitely by renewing before the sliding maximum-absence window (`KEPLOY_VM_MAX_IDLE_TTL`, default `7` days). If a machine stays offline past that window (`401 VM_LOGIN_IDLE_EXPIRED` / `REFRESH_CHAIN_EXPIRED`) or is revoked in the Console (`401 VM_MACHINE_REVOKED`), an operator must mint a fresh JWT and replace `/var/lib/keploy/credentials.json` in place (without restarting `keploy-agent.service`) or update `runner-token.jwt`.
- **Signed streaming capture and object-storage bodies:** Open chunked `/k8s-proxy/ds/stream` capture streams use `STREAMING-UNSIGNED-PAYLOAD` (in-transit integrity relies on CA-pinned TLS), and S3/MinIO object uploads do not carry signed body digests.
- **Unsupported targets and platforms:** Docker and Docker Compose, AWS ECS (EC2 and Fargate), Google Cloud Run, Windows and macOS VMs, `arm64` hosts, RHEL/Rocky/Alma 8 (kernel `4.18`), Amazon Linux 2 (kernel `4.14`), Amazon Linux 2023, Podman, rootless Docker, non-`systemd` process managers (`pm2`, `supervisord`, `nohup`, `cron`, or shared cgroups), and Unix domain sockets for local databases (TCP loopback is required; Unix domain sockets emit `CAPTURE_DEGRADED`).
- **Scale and attestation boundaries:** Multi-instance VM fleets, cross-replica stream rendezvous, hosted warm-pool SaaS runners, and hardware TPM or cloud instance attestation.

## Troubleshooting

| Symptom or error                                                   | Cause                                                                                                                                                                                                      | Resolution                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `404` on `/k8s-proxy/vm/*` or `replay-runner` refuses to start     | Feature flag not enabled.                                                                                                                                                                                  | Set `vmTarget.enabled=true` in Helm and `KEPLOY_ENABLE_TARGET_LINUX_VM=1` in `/etc/keploy/agent.env` and the `replay-runner` environment.                                                                                                                                                                                                |
| Helm template fails when `vmTarget.enabled=true`                   | Multi-replica or autoscaling enabled.                                                                                                                                                                      | Set `--set replicaCount=1 --set autoscaling.enabled=false`.                                                                                                                                                                                                                                                                              |
| `keploy-agent.service` exits immediately on startup                | Installed on a Kubernetes node, or missing/invalid CA pin or credentials.                                                                                                                                  | Never install `keploy-agent` on Kubernetes nodes. Check `journalctl -u keploy-agent.service` and confirm `/etc/keploy/agent.env`, `/etc/keploy/cp-ca.pem`, and mode-`0600` `/var/lib/keploy/credentials.json` and `/etc/keploy/provenance.key`.                                                                                          |
| `409 UNIT_STATUS_UNKNOWN` on preflight or start                    | Control plane has not received a unit-status report from the VM agent.                                                                                                                                     | Verify `keploy-agent.service` is active and that `(fleet, host, unit)` matches the minted `vm_agent` JWT and `/etc/keploy/agent.env`.                                                                                                                                                                                                    |
| `409 RESTART_CONFIRMATION_REQUIRED` or `409 STALE_PRE_RESTART_PID` | Pre-attach database sockets exist and require operator confirmation, or the app PID changed since preflight.                                                                                               | Re-run `/k8s-proxy/vm/record/preflight`, review `main_pid` and `pre_attach_db_sockets`, and retry `/k8s-proxy/vm/record/start` with `confirm_restart_once: true` and the current `expected_pre_restart_pid`.                                                                                                                             |
| `409 RESTART_NOT_PERMITTED`                                        | Target unit is not allowlisted in Polkit.                                                                                                                                                                  | Run `sudo /usr/libexec/keploy/keploy-allow-restart-unit <unit>` on VM A and retry.                                                                                                                                                                                                                                                       |
| `409 RESTART_ALREADY_CONSUMED_UNCOVERED`                           | `keploy-agent.service` restarted, crashed, or was manually upgraded while pooled database sockets stayed open after the one-time restart was already used.                                                 | Restart or reconnect the target application to open fresh covered sockets. For future token rotations, replace `/var/lib/keploy/credentials.json` in place without restarting `keploy-agent.service`.                                                                                                                                    |
| Summary shows `status: "failed"` after restart                     | The restarted unit failed to become active or ready.                                                                                                                                                       | Inspect `restart_receipt.error` and `restart_receipt.journal_excerpt` from `GET /k8s-proxy/vm/summary/{record_id}` and fix the service unit; Keploy never auto-retries failed restarts.                                                                                                                                                  |
| `401 VM_LOGIN_IDLE_EXPIRED` (`REFRESH_CHAIN_EXPIRED`) or `401 VM_MACHINE_REVOKED` | The machine was offline past the sliding maximum-absence window (`KEPLOY_VM_MAX_IDLE_TTL`, default `7` days), or it was removed or key-revoked in the Console. | Mint a new `vm_agent` or `replay_runner` JWT with your operator PAT and update `credentials.json` (in place, without restarting `keploy-agent.service`) or `runner-token.jwt` (then restart `replay-runner`). |
| `503 tunnel_not_connected` on preflight or start (Keploy Cloud) | The standalone VM control plane has not connected its outbound tunnel to Keploy Cloud (`KEPLOY_TUNNEL_ENABLED` disabled or unreachable). | Verify `KEPLOY_TUNNEL_ENABLED=true` in `/etc/keploy-cp/cp.env` (set automatically for Keploy Cloud by `keploy vm install`) and confirm outbound HTTPS connectivity to `api.keploy.io`. |
| `403 Forbidden` on `/k8s-proxy/ds/stream` or `/replay-jobs/*`      | Provenance key mismatch, clock skew over `+/-5m`, cross-fleet/cross-host/cross-unit token mismatch, or `--shared-token` passed in VM mode.                                                                   | Verify `KEPLOY_VM_PROVENANCE_KEY` matches between control plane and VM A, sync host NTP clocks, confirm JWT claims match `(fleet, host, unit, namespace)`, and use `--runner-token-file` instead of `--shared-token`.                                                                                                                    |
| `replay-runner` fails closed before starting a job                 | Unsupported Docker version, missing `nftables`/`iptables`, `kernel.perf_event_paranoid > 2`, subnet overlap, missing pinned digest, `exe_sha256` mismatch, or missing `apparmor_parser` on AppArmor hosts. | Upgrade Docker to `23.0.11+` / `25.0.5+` / `26.0.0+`, install `nftables` or `iptables`, set `kernel.perf_event_paranoid <= 2`, pass a non-overlapping `--vm-subnet`, pass `expected_image_digest` (or `<repo>@sha256:...`), rebuild/preload the image matching `exe_sha256`, and ensure `apparmor-utils` is installed on AppArmor hosts. |
| Replay on a kernel 5.10 host fails with an `RLIMIT_MEMLOCK` error  | Host kernel is below `5.11` (for example Debian 11 or Amazon Linux 2) and the restricted replay container does not grant `CAP_SYS_RESOURCE`.                                                               | Run replay on a host with Linux kernel `5.11` or newer (such as Debian 13 or Rocky Linux 9.9). Support for kernel `5.10` is planned.                                                                                                                                                                                                     |
| `CAPTURE_DEGRADED` reported on recording summary                   | Uncaptured TLS connections (`tls_capture_missed`), pre-attach MySQL `COM_STMT_EXECUTE` or compressed MySQL (`pre_attach_connection`), or local database traffic over a Unix domain socket.                 | Inspect `capture_warnings` in `/k8s-proxy/vm/summary/{record_id}`: verify JSSE/TLS attach for missed HTTPS/DB TLS ports, reconnect or run a confirmed restart-once for pre-attach MySQL prepared statements (disable `CLIENT_COMPRESS`), and switch local database connections from Unix domain sockets to TCP loopback.                      |

## Related

- [Self-hosted install](/traffic-replay/connect-cluster/self-hosted/) -- configure `k8s-proxy` with your own metadata database and object storage.
- [Tunnel or ingress URL](/traffic-replay/connect-cluster/tunnel-or-ingress/) -- expose `k8s-proxy` to external clients.
- [Helm values](/traffic-replay/helm-values/) -- reference for all `k8s-proxy` Helm chart values.
