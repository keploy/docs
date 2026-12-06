---
id: secret-protection
title: Secret protection
pagination_label: Secret protection in recordings
description: "Keep API keys, tokens and passwords out of recorded Keploy tests: Secret Protection obfuscates them, Encrypt Secrets encrypts them. How they differ, their defaults, and custom rules."
keywords:
  - secret protection
  - encrypt secrets
  - obfuscate
  - recorded secrets
---

Live traffic carries API keys, tokens and passwords, in headers, bodies and URLs. Keploy can keep them out of your recorded tests in two ways. **Only one can be on.**

|              | Secret Protection                                                                                                           | Encrypt Secrets                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| What it does | Detects secrets and **obfuscates** them in the recorded data                                                                | Detects secrets and **encrypts** them with AES-256-GCM, keys managed by Keploy's key service                              |
| At replay    | The obfuscated value is compared                                                                                            | The secret is decrypted, so responses are compared for real                                                               |
| Default      | On for clusters on Keploy Cloud, and for self-hosted clusters with no key service, when nothing is saved for the deployment | On for self-hosted clusters with a key service (the chart's `encryption: true`), when nothing is saved for the deployment |

## Which one

- **Secret Protection** when you only need the secrets hidden. The real value is gone from the recording.
- **Encrypt Secrets** when a replay has to compare the real value, and the recording must still not hold it in plain text.

## Change it

In **Start Recording**, step **Record config**, open **Advanced settings**. Switch **Secret Protection** or **Encrypt Secrets** on or off. The Console saves your choice with the deployment, and the defaults above no longer apply.

## Custom rules

Both detect common secrets on their own. Under **Custom rules**, add more: header names, body JSON keys and URL parameters, one per line. Encrypt Secrets also takes regex patterns: any field whose value matches is encrypted.

## Related

- [Keploy Cloud or self-hosted](/traffic-replay/connect-cluster/#choose-where-the-data-lives): where the recorded data is stored.
