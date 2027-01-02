---
id: security
title: Security and data
sidebar_label: Security and data
description: "For a security review of Keploy Traffic Replay: the permissions each capture mode needs, what leaves your network and to which host, where recordings are stored, and how secrets are masked before they are saved."
keywords:
  - keploy security
  - k8s-proxy permissions
  - rbac
  - linux capabilities
  - data residency
  - secret protection
---

This page collects what a security reviewer asks about Keploy Traffic Replay, with a link to the page that has the detail for each answer.

## Permissions per capture mode

Keploy records traffic in one of two capture modes, which you pick per cluster. See [DaemonSet vs sidecar](/traffic-replay/connect-cluster/capture-mode/).

|                       | DaemonSet mode                                                                                                                                                               | Sidecar mode                                                                                                                                                                                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| What runs             | k8s-proxy in the `keploy` namespace, and one Keploy agent pod per node                                                                                                       | k8s-proxy in the `keploy` namespace, and a Keploy agent container added to each pod you record, while the recording runs                                                                                                                                                 |
| Privileged pods       | Yes: the node agent needs `hostPID` and `SYS_PTRACE`, so the `keploy` namespace must allow privileged pods (`pod-security.kubernetes.io/enforce=privileged`)                 | Not for classic capture. With [low-latency capture](/traffic-replay/record-traffic/record-config/#low-latency-capture) on (the Console's default in sidecar mode), the sidecar is privileged, so an admission policy that blocks privileged sidecars needs it turned off |
| Linux capabilities    | The node agent pod gets `BPF`, `PERFMON`, `NET_ADMIN`, `SYS_PTRACE`, `SYS_RESOURCE` and `DAC_READ_SEARCH`, plus `SYS_ADMIN` unless you set `daemonset.includeSysAdmin=false` | Not listed in these docs                                                                                                                                                                                                                                                 |
| Your application pods | No extra capabilities. Their spec doesn't change; they restart once when a recording starts                                                                                  | An admission webhook adds the agent container, so the pod spec changes while the recording runs. With low-latency capture, Keploy reads traffic with eBPF and installs no Keploy CA in your app                                                                          |
| Write access          | Not to your app's pod specs. With DaemonSet mode on, the chart doesn't install the sidecar-injection webhook                                                                 | To your app's namespace: Keploy must be able to patch the app's deployments                                                                                                                                                                                              |
| Node requirements     | Linux kernel 5.10 or later on x86-64, 6.4 or later on arm64                                                                                                                  | With low-latency capture: Kubernetes 1.29 or later on every node, and Linux 6.4 or later on arm64 nodes                                                                                                                                                                  |

### Read-only recording

For clusters that refuse write access to a third-party workload, install the chart with `--set recording.readOnly=true`. k8s-proxy then gets a minimal RBAC role with no create, update, patch or delete rights. It needs DaemonSet mode, and recordings made this way have no auto-replay yet. See [Read-only recording](/traffic-replay/record-traffic/record-config/#read-only-recording).

### Auto-replay pods

Auto-replay runs your app in replay pods in the `keploy` namespace, not in your app's namespace, so a replay never inherits that namespace's quotas, NetworkPolicies or PodSecurity level. See [Where it runs](/traffic-replay/auto-replay/#where-it-runs).

Each replay pod gets its own NetworkPolicy, created before the pod, that blocks all outgoing traffic except DNS. Use a network plugin that enforces NetworkPolicy, such as Calico or Cilium, so a replay can't reach your real services. See how to [confirm it's enforced](/traffic-replay/auto-replay/how-it-works/#confirm-networkpolicy-is-enforced).

To keep replay pods out of the source cluster entirely, run them in a second cluster. The kubeconfig's account needs, in the replay namespace only: `create`, `get`, `list`, `update`, `patch` and `delete` on pods, services, networkpolicies, configmaps and secrets, plus `pods/portforward` and `pods/log`. See [Replay environments](/running-keploy/k8s-proxy-daemonset-architecture/).

## What leaves your network

Where your tests and mocks are kept decides what leaves your network. See [Where the data lives](/traffic-replay/connect-cluster/#choose-where-the-data-lives).

|                          | Keploy Cloud (the default)                                                                                                 | Self-hosted (Enterprise)                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What leaves your network | Recorded test data: requests, responses and the mocks of dependency calls                                                  | `k8s-proxy` sign-in, heartbeats, always-on usage metering (including cleartext recorded URL paths `endpointKeys` and raw recorder `failureReason` text on the wire, sanitized on ingest), app directory metadata, token checks, optional review lookups, and a daily bug summary (turn off with `bugSummary.enabled=false`). See [What is sent to Keploy](/traffic-replay/connect-cluster/what-is-sent-to-keploy/) for the full inventory, including `keploy-agent` and CLI telemetry |
| Where it goes            | Keploy, over outbound HTTPS to `api.keploy.io`                                                                             | Configured API server (`api.keploy.io:443` by default), your container image registry, plus `telemetry.keploy.io:443` and Sentry from `keploy-agent` and the CLI unless disabled with `KEPLOY_DISABLETELE=true` or `DO_NOT_TRACK=1`                                                                                                                                                                                                                                                   |
| Inbound access you open  | None with the Keploy tunnel (the default): k8s-proxy dials out and keeps the connection open. Or an ingress URL you expose | An ingress URL. Your team's browsers load the data straight from it, and CI calls it, so it must be reachable from both. There's no tunnel                                                                                                                                                                                                                                                                                                                                            |

Recorded traffic can carry API keys, tokens and passwords, so turn on [secret masking](#how-secrets-are-masked) before you record.

**Which Console may call k8s-proxy.** The Helm value `environment` decides which Keploy Console may call k8s-proxy from a browser. Keep `prod` (app.keploy.io) unless Keploy tells you otherwise. See [Helm values](/traffic-replay/helm-values/).

**Debug bundles.** A debug bundle holds a snapshot of the mocks and the app's logs for failed tests. Bundles built on every auto-replay stay in your cluster when it is self-hosted; otherwise they're sent to Keploy support. From CI, `keploy cloud replay` builds no bundle unless you pass `--save-debug-bundle` (kept on the machine) or `--share-debug-bundle` (also sent to Keploy). See [Debug bundles](/traffic-replay/troubleshooting/#debug-bundles).

**Logs and mismatch reports omit payload content by default (Keploy Enterprise).** In Keploy Enterprise, default logs and mismatch reports omit raw request and response payloads to keep sensitive traffic out of terminal output and log files. Set `KEPLOY_LOG_CONTENT=1` to opt in when debugging locally.

How k8s-proxy reaches Keploy, and the Helm values for the tunnel and the ingress URL, are in [Tunnel or ingress URL](/traffic-replay/connect-cluster/tunnel-or-ingress/).

## Where recordings are stored

| Setup                    | Tests, mocks and reports                        | Metadata, branches and reviews          |
| ------------------------ | ----------------------------------------------- | --------------------------------------- |
| Keploy Cloud             | In Keploy Cloud                                 | In Keploy Cloud                         |
| Self-hosted (Enterprise) | In your object storage: S3, GCS, Azure or MinIO | In a database you run: MongoDB or MySQL |

See [Self-hosted](/traffic-replay/connect-cluster/self-hosted/) for the setup and every Helm value it takes.

**How long they are kept.** These docs don't list a retention period for recorded tests and mocks. The one documented expiry is for debug bundles: old bundles expire and are cleaned up. For a retention commitment, ask Keploy.

## How secrets are masked

Keploy can keep API keys, tokens and passwords out of recorded tests in two ways, and only one can be on. See [Secret protection](/traffic-replay/record-traffic/secret-protection/).

|              | Secret Protection                                                                                                           | Encrypt Secrets                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| What it does | Detects secrets and obfuscates them in the recorded data. The real value is gone from the recording                         | Detects secrets and encrypts them with AES-256-GCM, with keys managed by Keploy's key service                             |
| At replay    | The obfuscated value is compared                                                                                            | The secret is decrypted, so responses are compared for real                                                               |
| Default      | On for clusters on Keploy Cloud, and for self-hosted clusters with no key service, when nothing is saved for the deployment | On for self-hosted clusters with a key service (the chart's `encryption: true`), when nothing is saved for the deployment |

Both detect common secrets on their own. Under **Custom rules** you can add header names, body JSON keys and URL parameters, and Encrypt Secrets also takes regex patterns. You set them in **Start Recording**, step **Record config**, under **Advanced settings**.

**Recording on your machine with the CLI.** `keploy record --enable-obfuscation` hides detected secrets in recorded tests and mocks before they're saved, and `keploy sanitize` removes sensitive data from tests already recorded. See the [CLI reference](/running-keploy/cli-commands/#sanitize).

## Related

- [DaemonSet vs sidecar](/traffic-replay/connect-cluster/capture-mode/)
- [Self-hosted](/traffic-replay/connect-cluster/self-hosted/)
- [What is sent to Keploy (self-hosted)](/traffic-replay/connect-cluster/what-is-sent-to-keploy/)
- [Helm values](/traffic-replay/helm-values/)
- [Secret protection](/traffic-replay/record-traffic/secret-protection/)
- [Responsible disclosure](/docs/security/): how to report a security issue in Keploy
