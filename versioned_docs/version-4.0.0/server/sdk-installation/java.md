---
id: java
title: Java Agent for Dynamic Deduplication
sidebar_label: Java
description: "Configure the Keploy Java agent for dynamic deduplication with in-process JaCoCo coverage."
tags:
  - java
  - coverage
  - deduplication
keywords:
  - Java
  - JaCoCo
  - Maven
  - Spring Boot
  - WAR
  - dynamic deduplication
---

import HowTo from '@site/src/components/HowTo';

<HowTo
name="Set up the Keploy Java agent for dedup and coverage"
description="Attach the Keploy Java agent (which bundles JaCoCo automatically), then replay with dynamic deduplication enabled."
totalTime="PT10M"
tools={["Java", "Maven", "Keploy CLI"]}
steps={[
{name: "Copy the Keploy Java agent", text: "Use the maven-dependency-plugin to copy io.keploy:keploy-sdk (>= 2.3.0, current 2.4.0) into your build."},
{name: "Run with keploy-sdk.jar", text: "Start the application with -javaagent:target/keploy-sdk.jar attached so coverage is recorded automatically without a separate JaCoCo agent."},
{name: "Replay with dedup", text: "Run keploy test with --dedup, then keploy dedup to list the duplicates and keploy dedup --rm to remove them."},
]}
visible={false}
/>

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Enterprise" offerings="Self-Hosted, Dedicated" />

The Keploy Java SDK is used as a Java agent for dynamic deduplication (available on the Enterprise plan) during replay/test mode. It collects per-testcase Java coverage and sends it to Keploy so duplicate testcases can be identified.

The Java agent does not record API traffic or mock dependencies. Record your Keploy tests separately, commit the generated test fixtures when you use them in CI, and run Java dedup during `keploy test --dedup`.

It works with apps that serve HTTP through Tomcat (8.5 to 11), Jetty (9.4 to 12.1) or Undertow (2.2 and 2.3), such as Spring Boot MVC and Dropwizard, as an executable jar, from a classpath or as a WAR (a WAR deployed in an external Tomcat or Jetty needs `KEPLOY_JAVA_CLASS_DIRS`). On other servers, such as Netty (Spring WebFlux), gRPC, Vert.x or Micronaut, Keploy keeps every test case. `keploy-sdk.jar` bundles the JaCoCo runtime agent and starts it automatically scoped to your application's own classes — do **not** attach a separate `-javaagent:...jacocoagent.jar`, which overrides the SDK's scoped embedded agent; Keploy then doesn't measure the run's code coverage.

## Requirements

- JVM application compiled for Java 27 or below (tested in CI on Java 8, 11, 17, 21, and 27; `keploy-sdk` `2.4.0` bundles JaCoCo `0.8.16`)
- `io.keploy:keploy-sdk` `>= 2.3.0` (current release: `2.4.0`) — required for safe duplicate removal
- Do **not** attach a separate `jacocoagent.jar`
- Keploy, signed in to an account on the Enterprise plan, with dynamic deduplication enabled

## Copy the Keploy Java Agent

`keploy-sdk.jar` is a runtime Java agent. Copy it into `target/` at build time. Do not add `io.keploy:keploy-sdk` under `<dependencies>` and do not import Keploy classes from your code.

```xml
<plugin>
  <groupId>org.apache.maven.plugins</groupId>
  <artifactId>maven-dependency-plugin</artifactId>
  <version>3.6.1</version>
  <executions>
    <execution>
      <id>copy-keploy-java-agent</id>
      <phase>package</phase>
      <goals><goal>copy</goal></goals>
      <configuration>
        <artifactItems>
          <artifactItem>
            <groupId>io.keploy</groupId>
            <artifactId>keploy-sdk</artifactId>
            <version>2.4.0</version>
            <outputDirectory>${project.build.directory}</outputDirectory>
            <destFileName>keploy-sdk.jar</destFileName>
          </artifactItem>
        </artifactItems>
      </configuration>
    </execution>
  </executions>
</plugin>
```

## Run with the Keploy Java Agent

Attach only `keploy-sdk.jar` in the application JVM. It starts its bundled JaCoCo agent automatically scoped to your application classes; do not add a second `-javaagent:...jacocoagent.jar`:

```bash
java \
  -javaagent:target/keploy-sdk.jar \
  -jar target/app.jar
```

The SDK auto-detects application classes from Maven `target/classes`, Gradle `build/classes/java/main`, executable jars, Spring Boot `BOOT-INF/classes`, servlet `WEB-INF/classes`, and the runtime classpath. For custom layouts, point it at the right directory or archive:

```bash
export KEPLOY_JAVA_CLASS_DIRS=/absolute/path/to/target/classes
```

## Replay with Dedup

```bash
keploy test \
  -c "java -javaagent:target/keploy-sdk.jar -jar target/app.jar" \
  --dedup \
  --language java
```

This produces `dedupData.yaml` (per-testcase coverage map). Then:

```bash
keploy dedup        # writes duplicates.yaml grouping the redundant testcases per test-set
keploy dedup --rm   # removes the redundant testcases from the local Keploy test set
```

## Docker

Keploy injects a shared `keploy-sockets-vol:/tmp` mount into the application container and the Keploy agent container at replay time, so the dedup sockets are visible on both sides. Keep `/tmp` writable; do not add a conflicting `/tmp` bind mount or `tmpfs`. Restricted containers (non-root user, read-only root filesystem, dropped capabilities) work as long as `/tmp` stays writable.

For shaded or uber-jar images, also copy the compiled application classes into the runtime image and set `KEPLOY_JAVA_CLASS_DIRS` so dependency classes do not participate in dedup signatures:

```dockerfile
COPY target/classes /app/classes
ENV KEPLOY_JAVA_CLASS_DIRS=/app/classes
```

## CI Guidance

CI should run replay/test mode against checked-in Keploy test fixtures. Do not record Java dedup fixtures in the pipeline unless you intentionally want to refresh them.

## Related

- [Keploy Go SDK — Install & Merge Test Coverage](/docs/server/sdk-installation/go/) — the Go SDK.
- [Keploy JavaScript SDK — Install & Merge Test Coverage](/docs/server/sdk-installation/javascript/) — the JS SDK.
- [Keploy Python SDK — Install & Merge Test Coverage](/docs/server/sdk-installation/python/) — the Python SDK.
