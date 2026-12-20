---
id: tls-and-auth
title: TLS and database authentication
sidebar_label: TLS and database auth
description: "Three recording settings for encrypted dependency calls: a client TLS private key for mutual TLS, the SCRAM-SHA-256-PLUS shim, and capturing TLS in passthrough mode."
keywords:
  - mutual tls
  - client tls private key
  - scram-sha-256-plus
  - tls passthrough
---

Keploy records the calls your app makes to its dependencies, including encrypted ones. Three kinds of connection need a setting first. **If your dependencies don't use them, skip this page.**

| Your app                                                                                                 | Setting                                                |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Connects to a dependency with a **client certificate** (mutual TLS), such as a MongoDB that requires one | [Client TLS Private Key](#client-tls-private-key)      |
| Logs in to a database with **SCRAM-SHA-256-PLUS**                                                        | [SCRAM-SHA-256-PLUS Channel Binding Shim](#scram-shim) |
| Must keep talking to the **real** dependency while Keploy captures packets                               | [Capture TLS in Passthrough Mode](#tls-passthrough)    |
| Runs on the **JVM** and calls **HTTPS**                                                                  | [Java TLS capture](/running-keploy/java-tls-capture/)  |

All three are in **Start Recording**, step **Record config**, under **Advanced settings**.

## Client TLS Private Key {#client-tls-private-key}

Upload the app's client key (PEM or KEY, up to 100 KB). Keploy needs it to capture outbound mutual-TLS calls.

Only sidecar capture with **Low-latency capture** off uses the key, because that's the one mode where calls pass through Keploy's proxy. The upload isn't shown in DaemonSet mode or while Low-latency capture is on. To use it, turn [Low-latency capture](/traffic-replay/record-traffic/record-config/#low-latency-capture) off first. A key you saved earlier is kept.

## SCRAM-SHA-256-PLUS Channel Binding Shim {#scram-shim}

Turn it on if the app authenticates to a database with SCRAM-SHA-256-PLUS.

## Capture TLS in Passthrough Mode {#tls-passthrough}

**Off by default.** Dependency traffic flows through to the real upstream, but Keploy terminates each TLS handshake it sees, so the captured packets can be decrypted with the TLS keylog. It goes with **Capture Packets**. See [Debugging](/traffic-replay/record-traffic/debugging/).

## Troubleshooting

- **A mutual-TLS database's calls aren't recorded.** In sidecar mode, turn **Low-latency capture** off and upload the **Client TLS Private Key**.
