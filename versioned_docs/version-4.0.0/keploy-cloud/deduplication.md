---
id: deduplication
title: Dynamic Deduplication
sidebar_label: Dynamic deduplication
description: "Use Keploy dynamic deduplication to identify redundant test cases and save time and resources."
tags:
  - explanation
  - feature guide
  - Test Deduplication
keywords:
  - dedup
  - keploy cloud
  - deduplication
  - duplicate tests
  - golang
  - testcases
toc_min_heading_level: 2
toc_max_heading_level: 4
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Enterprise" offerings="Self-Hosted, Dedicated" />

Dynamic deduplication finds recorded test cases that run the same code and removes the extra ones, so your test suite stays small without losing coverage. It works for Go and Java apps.

## How it works

1. Run `keploy test --dedup`. Keploy collects code coverage for each test case and saves it in `dedupData.yaml`.
2. Run `keploy dedup`. Keploy groups test cases that ran the same lines and returned the same status code, and lists the extra ones in `duplicates.yaml`.
3. Run `keploy dedup --rm` to move the duplicates out of your test sets.

```bash
keploy test -c "docker compose up" --container-name <container-name> --dedup
```

## Go apps

### 1. Add the Keploy Go SDK

```bash
go get github.com/keploy/go-sdk/v3/cover
```

Add this import to your main package:

```go
import _ "github.com/keploy/go-sdk/v3/cover"
```

### 2. Build with coverage

Add the coverage flags to the `go build` command in your Dockerfile or build script. Deduplication needs them to measure coverage:

```bash
go build -cover -covermode=atomic -coverpkg=./... -o /app/main .
```

### 3. Docker: keep /tmp writable

The runtime image needs no Go toolchain, so a distroless image works. Keploy shares coverage data through `/tmp`, so keep `/tmp` writable in the app container.

### 4. Find and remove duplicates

Run the tests with `--dedup`. For Docker:

```bash
keploy test -c "docker compose up" --container-name <container-name> --dedup
```

For a native app:

```bash
keploy test -c ./main --dedup
```

Keploy writes `dedupData.yaml`. Then run:

```bash
keploy dedup
```

Keploy writes `duplicates.yaml`, which lists the test cases it found to be duplicates. See [Remove the duplicates](#remove-the-duplicates).

:::note
If the test run logs `dynamic dedup: tests of this test set were not measured`, Keploy collected no coverage and writes no `dedupData.yaml`, so `keploy dedup` has nothing to read. Check that the app imports `go-sdk/v3/cover` and was built with the flags above. In a test with CLI 3.9.31 on macOS, with the app running natively, this happened and no `dedupData.yaml` was written.
:::

## Java apps

### 1. Get the Keploy and JaCoCo agents

Java dynamic deduplication uses JaCoCo runtime coverage. Attach the Keploy Java agent to emit per-test coverage signals, and attach the JaCoCo runtime agent so the SDK can read the coverage data. The Java agent is framework-agnostic across Spring Boot, Dropwizard/Jersey, plain executable jars, classpath-based apps, servlet/WAR archives, etc.

Both agents attach at JVM startup via `-javaagent:`. They do not modify your application bytecode either at compile time or while classes load, so no source code or `pom.xml` changes are required to enable dedup.

Per-test coverage needs `keploy-sdk` 2.2.0 or later. The examples use 2.3.2. You only need `keploy-sdk.jar` and `jacocoagent.jar` available on disk wherever you reference them with `-javaagent:` at runtime. Fetch them in whichever way fits your workflow:

**Option A**, one-off fetch with the Maven CLI:

```bash
mvn dependency:copy \
  -Dartifact=io.keploy:keploy-sdk:2.3.2 \
  -DoutputDirectory=target -Dmdep.stripVersion=true

mvn dependency:copy \
  -Dartifact=org.jacoco:org.jacoco.agent:0.8.12:jar:runtime \
  -DoutputDirectory=target -Dmdep.stripVersion=true
```

**Option B**, direct download from Maven Central (no Maven required):

```bash
mkdir -p target

curl -L -o target/keploy-sdk.jar \
  https://repo.maven.apache.org/maven2/io/keploy/keploy-sdk/2.3.2/keploy-sdk-2.3.2.jar

curl -L -o target/jacocoagent.jar \
  https://repo.maven.apache.org/maven2/org/jacoco/org.jacoco.agent/0.8.12/org.jacoco.agent-0.8.12-runtime.jar
```

**Option C**, let your Maven build copy them automatically. If you'd rather Maven fetch the agents during your normal build, add the following plugin block to your `pom.xml`. It runs at the `package` phase and only copies the two JARs alongside your app jar; it does not alter the compile classpath, your application bytecode, or any source file:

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
            <version>2.3.2</version>
            <outputDirectory>${project.build.directory}</outputDirectory>
            <destFileName>keploy-sdk.jar</destFileName>
          </artifactItem>
        </artifactItems>
      </configuration>
    </execution>
    <execution>
      <id>copy-jacoco-agent</id>
      <phase>package</phase>
      <goals><goal>copy</goal></goals>
      <configuration>
        <artifactItems>
          <artifactItem>
            <groupId>org.jacoco</groupId>
            <artifactId>org.jacoco.agent</artifactId>
            <version>0.8.12</version>
            <classifier>runtime</classifier>
            <type>jar</type>
            <outputDirectory>${project.build.directory}</outputDirectory>
            <destFileName>jacocoagent.jar</destFileName>
          </artifactItem>
        </artifactItems>
      </configuration>
    </execution>
  </executions>
</plugin>
```

Run the app with both agents attached:

```bash
java \
  -javaagent:target/keploy-sdk.jar \
  -javaagent:target/jacocoagent.jar \
  -jar target/app.jar
```

### 2. Build the app

Build the application before running Keploy so the Java class files are available for coverage analysis:

```bash
mvn clean package -DskipTests
```

By default, the SDK scans Maven `target/classes`, Gradle `build/classes/java/main`, executable jars, Spring Boot `BOOT-INF/classes`, servlet `WEB-INF/classes`, and runtime classpath archives. For custom layouts or restricted Docker images, set `KEPLOY_JAVA_CLASS_DIRS` to the class directories or archives that should be analyzed. For shaded or uber-jar Docker images, copy the compiled application classes into the image and point `KEPLOY_JAVA_CLASS_DIRS` at that directory so dependency classes do not participate in dedup signatures.

### 3. Docker: copy the agents into the image

When you use Docker or Docker Compose, copy four artifacts into the runtime image and attach both agents in the entrypoint:

```dockerfile
COPY target/app.jar           /app/app.jar
COPY target/keploy-sdk.jar    /app/keploy-sdk.jar
COPY target/jacocoagent.jar   /app/jacocoagent.jar
COPY target/classes           /app/classes

ENV KEPLOY_JAVA_CLASS_DIRS=/app/classes

ENTRYPOINT ["java", \
  "-javaagent:/app/keploy-sdk.jar", \
  "-javaagent:/app/jacocoagent.jar", \
  "-jar", "/app/app.jar"]
```

Keploy injects a shared `keploy-sockets-vol:/tmp` mount into both the application container and the Keploy agent container at replay time so the dedup sockets are visible on both sides. Keep `/tmp` writable in the container; do not add a conflicting `/tmp` bind mount or `tmpfs`. Restricted containers (non-root user, read-only root filesystem, dropped capabilities) work as long as `/tmp` stays writable.

### 4. Find and remove duplicates

For Docker, run:

```bash
keploy test -c "docker compose up" --container-name <container-name> --dedup --language java
```

For Native, run:

```bash
keploy test -c "java -javaagent:target/keploy-sdk.jar -javaagent:target/jacocoagent.jar -jar target/app.jar" --dedup --language java
```

This produces `dedupData.yaml`, a per-testcase coverage map (`testSetID/testCaseID` to executed lines per source file) Keploy uses to compute redundancy.

```bash
keploy dedup
```

This reads `dedupData.yaml` and writes `duplicates.yaml`, listing the test cases that are duplicates, grouped by test set.

## Remove the duplicates

```bash
keploy dedup --rm
```

`--rm` moves the test cases in `duplicates.yaml` into a `dedupDropped/` folder in your project. You can restore them for 30 days.

| Flag        | What it does                                                                                                               |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `--rm`      | Move the duplicates into `dedupDropped/`.                                                                                  |
| `--keep`    | How many passing test cases to keep in each group of duplicates (1 to 10). Keploy keeps the most different requests first. |
| `--restore` | Move the test cases in `dedupDropped/` back into their test sets.                                                          |
| `--purge`   | Delete the test cases in `dedupDropped/` for good.                                                                         |

## Related

- [Static deduplication](/docs/keploy-cloud/static-deduplication/): drop duplicate request shapes while recording.
- [Cloud replay command reference](/docs/keploy-cloud/cloud-replay/): replay with the `--dedup` flag.
- [LLM workflow (smart tests)](/docs/keploy-cloud/smart-set-agent/): the deduplicated smart-set workflow.
