---
id: database-mocks
title: Serve MySQL mocks and switch scenarios
sidebar_label: Database mocks & scenarios
description: "Run pure-Go MySQL sequence Virtual Services without a live database, cycle responses with afterLast: wrap, and switch named scenarios live using keploy vs scenario."
tags:
  - virtual services
  - mysql
  - database mocks
  - scenarios
  - keploy vs
keywords:
  - keploy mysql virtual service
  - keploy vs scenario
  - afterLast wrap
  - standalone mysql mock server
  - self-hosted database virtual service
---

# Serve MySQL mocks and switch scenarios

Keploy Virtual Services serve recorded **MySQL** traffic directly over TCP using a pure-Go MySQL v10 protocol listener—requiring **zero live MySQL instance**, **zero eBPF**, and **zero CGO**. You can combine HTTP, HTTPS/HTTP2, and MySQL listeners in a single `virtual-service.yaml`, cycle recorded sequences with `afterLast: wrap`, and switch named mock corpora live with `keploy vs scenario`.

Standalone Virtual Services are available in the Keploy Enterprise CLI binary; open-source `keploy` does not include `keploy mock serve` or `keploy vs`.

## Serve recorded MySQL mocks without a live database

Add a `protocol: mysql` binding in `virtual-service.yaml` (or pass `--bind mysql://127.0.0.1:3306=orders-db:3306` on the CLI):

```yaml
version: keploy.io/v1alpha1
name: commerce-stack-vs
mode: sequence
afterLast: wrap
onMiss: "404"
bindings:
  - listen: 127.0.0.1:19940
    target: inventory.internal
    protocol: https
  - listen: 127.0.0.1:19941
    target: orders-db.internal:3306
    protocol: mysql
admin:
  listen: 127.0.0.1:19942
  tokenEnv: KEPLOY_VS_ADMIN_TOKEN
tls:
  enabled: true
  hosts:
    - 127.0.0.1
    - localhost
    - inventory.internal
source:
  path: ./keploy
  sets:
    - baseline
scenarios:
  degraded:
    path: ./keploy
    sets:
      - degraded
```

Start the Virtual Service and export a Java JSSE truststore alongside the MySQL listener:

```bash
export KEPLOY_VS_ADMIN_TOKEN="replace-with-at-least-16-char-token"
keploy vs serve -f ./virtual-service.yaml \
  --tls-ca-out ./ca.crt \
  --tls-truststore-out ./truststore.jks \
  --detach
```

Point your application's MySQL client at `127.0.0.1:19941` and your HTTPS/JSSE client at `https://127.0.0.1:19940` (`-Djavax.net.ssl.trustStore=./truststore.jks -Djavax.net.ssl.trustStorePassword=changeit`).

### How MySQL sequence matching works

- **Protocol handling:** The MySQL listener completes the MySQL v10 handshake (`HandshakeV10` / `HandshakeResponse41` / `OK`) and answers `COM_QUERY` and prepared-statement requests directly from recorded `kind: MySQL` Mocks in timestamp order.
- **Unmatched queries:** When an incoming SQL query has no matching recorded Mock, the listener returns a standard MySQL `ERRPacket` (`0xFF`) to the client and records a redacted miss entry under `GET /misses` (inspectable via `keploy vs explain-miss`). SQL credential literals (such as passwords or bearer tokens inside query clauses) are redacted before recording misses.
- **No external network calls:** All protocol handling and mock loading run strictly inside the local process or container.

## Choose `afterLast: repeat-last` vs `afterLast: wrap`

When a matching HTTP or MySQL request repeats more times than there are recorded responses in the sequence, `afterLast` controls cursor behavior:

| Policy                  | Behavior after the final recorded response                                                                    | Best suited for                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `repeat-last` (default) | Clamps at the final recorded response until `keploy vs reset` (`POST /reset`) or a scenario switch is invoked | Steady-state polling and idempotent read verification                         |
| `wrap`                  | Rotates back to index `0` and cycles through the recorded sequence in order                                   | Load tests, repeating integration flows, and long-running shared environments |

You can set `afterLast: wrap` in `virtual-service.yaml` or override it on the CLI with `--after-last wrap`:

```bash
keploy vs serve -f ./virtual-service.yaml --after-last wrap --detach
```

When `keploy vs manifest` renders Kubernetes YAML for a spec with `afterLast: wrap`, it automatically forwards `--after-last wrap` to the container arguments.

## Switch named scenarios live with `keploy vs scenario`

Define additional named corpora under `scenarios:` in `virtual-service.yaml` (the `default` scenario always maps to `source:`). At runtime, switch every active HTTP, HTTPS/H2, and MySQL listener atomically without restarting the Virtual Service:

```bash
# Switch to the "degraded" scenario (resets cursors and clears prior misses)
keploy vs scenario degraded --admin http://127.0.0.1:19942

# Switch back to the default corpus
keploy vs scenario default --admin http://127.0.0.1:19942
```

Or call the Admin API directly:

```bash
curl -fsS -X POST \
  -H "Authorization: Bearer $KEPLOY_VS_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"scenario":"degraded"}' \
  http://127.0.0.1:19942/scenario
```

Key guarantees of scenario switching:

- **Atomic across protocols:** All HTTP, HTTPS/H2, and MySQL sequence cursors rewind to index `0`, recorded misses clear, `requests_served` zeroes, and subsequent calls immediately serve the selected scenario's Mocks.
- **Validation:** Invalid JSON or an empty scenario name returns `400 Bad Request`; requesting an unknown scenario name returns `404 Not Found` with the list of `available_scenarios`; invalid scenario names in `virtual-service.yaml` (or trying to redefine `"default"`) are refused at load time with `REFUSE_INVALID_SCENARIO`, while empty `scenarios.<name>.sets` emits `REFUSE_EMPTY_SOURCE`.
- **Auth enforced:** `POST /scenario` enforces the same `KEPLOY_VS_ADMIN_TOKEN` bearer-token and loopback CSRF/DNS-rebinding protections as `POST /reset` and `POST /stop`.

## Self-hosted and air-gapped Kubernetes deployment

To run a multi-protocol HTTPS/H2 + MySQL Virtual Service inside an air-gapped Kubernetes cluster (including Kind):

1. Build `build/Dockerfile.vs` and push it to your internal registry mirror.
2. Render the non-root `Deployment` and `ClusterIP` `Service` YAML with `--registry-prefix`:

```bash
keploy vs manifest \
  -f ./virtual-service.yaml \
  -n keploy-vs-airgap \
  --image ghcr.io/keploy/keploy-vs:latest \
  --registry-prefix mirror.internal:5000 \
  --admin-secret commerce-vs-admin \
  --spec-configmap commerce-vs-spec \
  --mocks-configmap commerce-vs-mocks \
  --tls-ca-secret commerce-vs-tls-ca \
  -o ./commerce-vs-manifest.yaml
```

3. Populate the mocks ConfigMap with flat mock files referenced by `source.sets` / `scenarios.<name>.sets`, mount your CA secret (`ca.crt` and `ca.key`) via `--tls-ca-secret` (mounted read-only at `/etc/keploy-vs/tls`), and apply a default-deny egress `NetworkPolicy` allowing only intra-namespace traffic and cluster DNS (`kube-system` UDP/TCP `53`). The generated manifest already sets `DO_NOT_TRACK=1`, `KEPLOY_DISABLE_AUTO_UPDATE=1`, `automountServiceAccountToken: false`, `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, `SecretKeyRef` for `KEPLOY_VS_ADMIN_TOKEN`, and strictly zero `Ingress`, `LoadBalancer`, or `NodePort` resources.

## Related

- [Understand virtual services](./overview.md)
- [Run a virtual service from recordings](./serve-from-recordings.md)
- [Operate and troubleshoot virtual services](./admin-api-and-troubleshooting.md)
- [Virtual service specification reference](./reference.md)
