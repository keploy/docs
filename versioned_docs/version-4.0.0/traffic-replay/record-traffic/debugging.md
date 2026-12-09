---
id: debugging
title: Debug a recording
sidebar_label: Debugging
description: "The three debugging switches in Record config: Capture Packets, Debug Bundle and Debug Logs. What each collects, where it goes, and when to turn it on."
keywords:
  - debug bundle
  - capture packets
  - debug logs
  - pcap
---

Three switches collect extra evidence when a recording or a replay goes wrong. **All three are off by default.** Turn one on when you're chasing a problem, and off again afterwards.

| Switch              | What it collects                                                                                      | Where it goes                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Capture Packets** | Raw packets (`traffic.pcap`) and the TLS keylog (`sslkeys.log`), with each test set                   | Into the debug bundle                                                                                                                      |
| **Debug Bundle**    | A [debug bundle](/traffic-replay/troubleshooting/#debug-bundles), built on every auto-replay interval | On Keploy Cloud, **it's sent to Keploy support**. On a self-hosted cluster it stays in your cluster, under the test set on **Recordings**. |
| **Debug Logs**      | Nothing new: it sets the agent to log at debug level                                                  | The agent's logs                                                                                                                           |

## Before you turn on Capture Packets or Debug Bundle

Both hold your traffic in full. The packet capture comes with the TLS keylog, so its encrypted calls can be read. On Keploy Cloud a debug bundle leaves your cluster. Turn them on for the service you're debugging only.

## Without these switches

A run with at least one unreplayable test already offers **Download debug bundle**, with a snapshot of the mocks and the app's logs. Try that first. See [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/).

## Turn one on

In **Start Recording**, step **Record config**, open **Advanced settings**. The three switches are at the bottom.
