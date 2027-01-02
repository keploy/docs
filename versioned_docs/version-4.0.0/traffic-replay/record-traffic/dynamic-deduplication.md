---
id: dynamic-deduplication
title: Dynamic deduplication
description: "Dynamic deduplication in Record config: Keploy removes tests that run the same code path as duplicates (not kept as tests; they can't be restored) during auto-replay, for Java and Go apps. How it differs from static deduplication, what each language needs, and how many tests each group keeps."
keywords:
  - dynamic deduplication
  - duplicate tests
  - java
  - go
  - tests kept per duplicate group
---

**Off by default. For Java and Go apps.** Dynamic deduplication finds tests that exercise the **same code path** in your app, and removes the extras as duplicates (not kept as tests; they can't be restored). It runs during auto-replay, not while recording.

## Static or dynamic

Only one can be on. Turning one on turns the other off.

|            | Static deduplication                    | Dynamic deduplication                      |
| ---------- | --------------------------------------- | ------------------------------------------ |
| Default    | On                                      | Off                                        |
| Works on   | Any app                                 | Java and Go apps                           |
| Decides by | The **shape** of the request            | The **code path** the request runs         |
| When       | While recording: a duplicate is dropped | During auto-replay: a duplicate is removed |
| Needs      | Nothing                                 | Java: nothing. Go: a coverage build        |

Start with [static deduplication](/keploy-cloud/static-deduplication/): it's on already and needs nothing from your app. Switch to dynamic when you want duplicates judged by what your code does, not by what the request looks like.

## Turn it on

In **Start Recording**, step **Record config**, switch on **Dynamic deduplication**.

<Screenshot src="/img/traffic-replay/console/record-config.webp" alt="The Record config step: Low Latency Mode on, Filters, Static deduplication on, and Dynamic deduplication" width="560" />

## What your app needs

| Language | What to do                                                                                                                                                                                                                                                          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Java** | Nothing. Keploy adds its coverage agent to the replay pod. Don't put `keploy-sdk.jar` or a JaCoCo agent in the app's image. The app must be compiled for Java 26 or below (Java 27 from k8s-proxy 3.9.0); a newer one gets no coverage, so no duplicates are found. |
| **Go**   | Build the app with `-cover -covermode=atomic`, and use `github.com/keploy/go-sdk/v3` v3.4.1 or newer. Your cluster's admin sets `dedupCoverage.language=go` in the k8s-proxy Helm values.                                                                           |

The language is one setting for the whole k8s-proxy installation: Java or Go, not both. See [Go apps](/keploy-cloud/deduplication/#go-apps) for the Go build steps.

## How many tests each group keeps

**Tests kept per duplicate group**, from 1 to 10. Each code path keeps up to that many tests: the ones whose requests differ most, so the group still has others when one of them later fails. Leave it blank for the cluster's default, 3 unless your admin changed it.

## Code paths without source & CI source push {#ci-source-push}

During auto-replay on Java apps, Keploy records bytecode-level coverage (classes, methods, line ranges, branch counts, and bytecode probe hits) directly from the JVM without needing source code in the cluster.

When you open a test's **Code path** view before source has been pushed for that build, Keploy shows the full class, method, line-range, branch, and bytecode-probe breakdown alongside a **Set up CI source push** prompt.

The build ID (`jv1-<32 hex>`) is computed from the JVM's loaded classes during auto-replay and belongs to that specific build. Click **Set up CI source push** in the console to copy a prefilled CLI or GitHub Actions snippet containing your app's `--cloud-app-id` and `--build-id`, then run it from the exact git commit that produced the build:

```bash
KEPLOY_API_KEY="$KEPLOY_API_KEY" keploy coverage push-source \
  --cloud-app-id '<YOUR_APP_ID>' \
  --build-id '<BUILD_ID>'
```

Because each `--build-id` identifies one build and the newest snapshot pushed for that build ID wins, run the GitHub Actions step as a manual (`workflow_dispatch`) or build-scoped job pinned to that build's commit (`ref`) rather than reusing one static build ID on every push. If your repository uses git submodules, set `submodules: recursive` on `actions/checkout` because `push-source` refuses uninitialized submodules in scope:

```yaml
- uses: actions/checkout@v4
  with:
    ref: <BUILD_COMMIT_SHA>
    submodules: recursive
- name: Install Keploy
  run: |
    source /dev/stdin <<<"$(curl -fsSL https://keploy.io/ent/install.sh || echo 'echo Keploy installer download failed >&2; return 1')"
- name: Push source snapshot to Keploy
  env:
    KEPLOY_API_KEY: ${{ secrets.KEPLOY_API_KEY }}
  run: |
    keploy coverage push-source \
      --cloud-app-id '<YOUR_APP_ID>' \
      --build-id '<BUILD_ID>'
```

- Only git-tracked `.java` and `.go` source files are uploaded, sealed under your organization's envelope key (requires **Store source for code coverage** in organization settings, on by default).
- For Java builds (`jv1-...`), `push-source` derives source roots from your Maven or Gradle build files (`pom.xml`, `build.gradle`, `build.gradle.kts`) or compiled classes directories (`target/classes`, `build/classes`) in scope. If your checkout has no build module or classes directory in scope (or uses custom roots outside Maven/Gradle), pass `--java-source-root <root>` (repeatable).
- If two files in the CI checkout share the same Java class path, only that colliding class is marked ambiguous instead of blocking the rest of the snapshot; pass `--dir <module>` or `--java-source-root <root>` to scope the push to the built module.
- Uninitialized git submodules in scope refuse the push so hidden sources are never missed; initialize them (`submodules: recursive` in `actions/checkout`) or scope past them with `--dir <module>` or `--java-source-root <root>`.
- Self-hosted organizations never send source to Keploy Cloud; `push-source` checks the organization's deployment mode before contacting the coverage API and refuses the upload with an error when self-hosted.
- Push from the exact commit the build was made from. Keploy rejects a Java file that is too short for the build, but it cannot detect every difference, so source from another commit can show highlights on the wrong lines.
- Once the command finishes, click **Check for source** in the console to render the highlighted source lines without re-running auto-replay.

## Outside Kubernetes

For the `keploy` CLI on your machine, with the Go SDK or the Java agents, see [Dynamic deduplication with the CLI](/keploy-cloud/deduplication/).
