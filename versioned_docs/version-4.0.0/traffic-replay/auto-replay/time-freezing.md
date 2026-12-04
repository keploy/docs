---
id: time-freezing
title: Time freezing
description: "Keploy replays your app with its clock set to when each test was recorded, so dates and expiring tokens match. When it's on, and which runs use the real clock."
keywords:
  - time freezing
  - freeze time
  - go
  - auto replay
---

**On by default.** **Freeze time** is already switched on in the **Auto replay** step, so you don't have to do anything. Keploy replays the app with its clock set to the moment each test was recorded. Tokens that expire and dates in responses then come out the same as when they were recorded, so they don't fail the test.

## Should I turn it off?

Leave it on. With it off, a replay uses the real clock, so tests can fail on dates or expiring tokens alone.

## When it's on

- **Recordings and replays you start in the Console:** the **Freeze time** switch, on by default.
- **Recordings you start with `keploy k8s record start`:** their auto-replay uses the **Freeze time** setting saved with the deployment, and freezes time when nothing is saved.
- **In-cluster replays you start with `keploy cloud replay --trigger`:** they run on the deployment's saved auto-replay settings, so the same switch applies.
- **`keploy cloud replay`** in CI or on your machine.

## Runs that use the real clock

- Any run after you switch **Freeze time** off for the deployment.
- For a Go app whose pod spec sets no `command:` (it starts from the image's `ENTRYPOINT`): in-cluster replays (auto-replay or the Console's **Replay**) after k8s-proxy has restarted or been upgraded since the deployment was last recorded, until you record it again.
- Go apps in the cluster, if you override the agent image with an untagged image or one older than 3.7.22.

## Go apps

For Go 1.20 and later, Keploy patches a stock Go binary itself: you don't change your app or image.

The Console also shows a manual route. **Setup for Go**, next to the **Freeze time** switch, opens **Go application: Dockerfile setup**, for Go 1.22 and later. It patches the image you build:

```dockerfile
# Download the time freeze agent (use go_freeze_time_arm64 on arm64)
ADD https://keployenterprise.blob.core.windows.net/releases/latest/assets/go_freeze_time_amd64 /lib/keploy/go_freeze_time_amd64

# set suitable permissions
RUN chmod +x /lib/keploy/go_freeze_time_amd64

# run the binary
RUN /lib/keploy/go_freeze_time_amd64

# build your binary with fake time (during test mode)
RUN go build -tags=faketime <your_main_file>
```

- Add the `faketime` tag for the test build only, not for the image you ship.
- Rebuild the image before you start the recording.
- To keep it out of your production image, build the patched one separately and give it as the **Replay image** in the same dialog.

## Troubleshooting

- **Tests fail only on dates or expiring tokens.** That run used the real clock. Check the list above; to freeze it, start the recording from the Console.
