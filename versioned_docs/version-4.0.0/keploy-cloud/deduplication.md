---
id: deduplication
title: Dynamic Deduplication
sidebar_label: Dynamic Deduplication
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

## Why Dynamic Deduplication? ❄️

When developing or maintaining a software, it is common for test suites to grow in size. This often results in redundancy, as many test cases cover the same functions or scenarios. This is where Test Deduplication comes into play.

It simplifies the testing process by identifying redundant test cases, which saves time and resources while keeping the testcases that add value to the overall coverage of the application.

## Usage 🛠️

To collect coverage for dynamic deduplication, run:

```bash
keploy test -c "docker compose up" --containerName containerName --dedup
```

### For Golang Applications

#### 1. Pre-requisite

Install `github.com/keploy/go-sdk/v3` (**`>= v3.4.1`** is required for safe duplicate removal):

```bash
go get github.com/keploy/go-sdk/v3@latest
```

Ensure your `go.mod` resolves `github.com/keploy/go-sdk/v3` to `v3.4.1` or newer.

Add the following blank import at the top of your `main` package:

```go
import _ "github.com/keploy/go-sdk/v3/keploy"
```

#### 2. Build Configuration

Update the `go build` command in your Dockerfile (or native build script) to include coverage flags. These are required for deduplication to calculate coverage accurately.

```bash
RUN go build -cover -covermode=atomic -coverpkg=./... -o /app/main .
```

#### 3. Dockerfile Configuration (Important for Docker Users)

The runtime image needs no Go toolchain, so slim and distroless images work. It needs a writable `/tmp`.

#### 4. Run Deduplication

For Docker, run:

```bash
keploy test -c "docker compose up" --containerName containerName --dedup
```

For Native, run:

```bash
keploy test -c ./main --dedup
```

This will generate a `dedupData.yaml` file.

After this, run:

```bash
keploy dedup
```

This command will create a `duplicates.yaml` file which will contain all the test cases which were found to be duplicate.

In order to remove all the duplicate test cases, run the following command:

```bash
keploy dedup --rm
```

`keploy dedup` keeps up to 3 tests of each duplicate group and lists the others. To keep another number, run `keploy dedup --keep N` (1 to 10) before `keploy dedup --rm`; `--rm` itself doesn't use `--keep`. `keploy dedup --rm` moves the listed duplicates to `dedupDropped/`. Run `keploy dedup --restore` within 30 days to bring them back.

### For Java Applications

#### 1. Pre-requisite

Java dynamic deduplication requires **`io.keploy:keploy-sdk` `>= 2.3.0`** (current release: **`2.4.0`**).

`keploy-sdk.jar` bundles the JaCoCo runtime agent (`0.8.16` in `2.4.0`, supporting bytecode up to Java 27) and starts it automatically scoped to your application's own classes. It works with apps that serve HTTP through Tomcat (8.5 to 11), Jetty (9.4 to 12.1) or Undertow (2.2 and 2.3), such as Spring Boot MVC and Dropwizard, as an executable jar, from a classpath or as a WAR (a WAR deployed in an external Tomcat or Jetty needs `KEPLOY_JAVA_CLASS_DIRS`). On other servers, such as Netty (Spring WebFlux), gRPC, Vert.x or Micronaut, Keploy keeps every test case.

> **Important:** Attach **only** `-javaagent:.../keploy-sdk.jar`. Do **not** download or attach a separate `-javaagent:.../jacocoagent.jar` alongside it — adding a duplicate JaCoCo agent overrides the SDK's scoped embedded agent and can mismatch JaCoCo versions; Keploy then doesn't measure the run's code coverage. Also do not add `io.keploy:keploy-sdk` under `<dependencies>`.

You only need `keploy-sdk.jar` available on disk wherever you reference it with `-javaagent:` at runtime. Fetch it in whichever way fits your workflow:

**Option A**, one-off fetch with the Maven CLI:

```bash
mvn dependency:copy \
  -Dartifact=io.keploy:keploy-sdk:2.4.0 \
  -DoutputDirectory=target -Dmdep.stripVersion=true
```

**Option B**, direct download from Maven Central (no Maven required):

```bash
mkdir -p target

curl -L -o target/keploy-sdk.jar \
  https://repo.maven.apache.org/maven2/io/keploy/keploy-sdk/2.4.0/keploy-sdk-2.4.0.jar
```

**Option C**, let your Maven build copy it automatically. If you'd rather Maven fetch the agent during your normal build, add the following plugin block to your `pom.xml`. It runs at the `package` phase and only copies `keploy-sdk.jar` alongside your app jar; it does not alter the compile classpath, your application bytecode, or any source file:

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

Run the app with the Keploy Java agent attached:

```bash
java \
  -javaagent:target/keploy-sdk.jar \
  -jar target/app.jar
```

#### 2. Build Configuration

Build the application before running Keploy so the Java class files are available for coverage analysis:

```bash
mvn clean package -DskipTests
```

By default, the SDK scans Maven `target/classes`, Gradle `build/classes/java/main`, executable jars, Spring Boot `BOOT-INF/classes`, servlet `WEB-INF/classes`, and runtime classpath archives. For custom layouts or restricted Docker images, set `KEPLOY_JAVA_CLASS_DIRS` to the class directories or archives that should be analyzed. For shaded or uber-jar Docker images, copy the compiled application classes into the image and point `KEPLOY_JAVA_CLASS_DIRS` at that directory so dependency classes do not participate in dedup signatures.

#### 3. Dockerfile Configuration (Important for Docker Users)

When you use Docker or Docker Compose, copy your app jar, `keploy-sdk.jar`, and compiled classes into the runtime image, and attach only `keploy-sdk.jar` in the entrypoint:

```dockerfile
COPY target/app.jar           /app/app.jar
COPY target/keploy-sdk.jar    /app/keploy-sdk.jar
COPY target/classes           /app/classes

ENV KEPLOY_JAVA_CLASS_DIRS=/app/classes

ENTRYPOINT ["java", \
  "-javaagent:/app/keploy-sdk.jar", \
  "-jar", "/app/app.jar"]
```

Keploy injects a shared `keploy-sockets-vol:/tmp` mount into both the application container and the Keploy agent container at replay time so the dedup sockets are visible on both sides. Keep `/tmp` writable in the container; do not add a conflicting `/tmp` bind mount or `tmpfs`. Restricted containers (non-root user, read-only root filesystem, dropped capabilities) work as long as `/tmp` stays writable.

#### 4. Run Deduplication

For Docker, run:

```bash
keploy test -c "docker compose up" --container-name containerName --dedup --language java
```

For Native, run:

```bash
keploy test -c "java -javaagent:target/keploy-sdk.jar -jar target/app.jar" --dedup --language java
```

This produces `dedupData.yaml`, a per-testcase coverage map (`testSetID/testCaseID` to executed lines per source file) Keploy uses to compute redundancy.

```bash
keploy dedup
```

This reads `dedupData.yaml` and writes `duplicates.yaml`, listing the testcases that dedup marked redundant (grouped by test-set). To remove those testcases from the local Keploy test set:

```bash
keploy dedup --rm
```

`keploy dedup` keeps up to 3 tests of each duplicate group and lists the others. To keep another number, run `keploy dedup --keep N` (1 to 10) before `keploy dedup --rm`; `--rm` itself doesn't use `--keep`. `keploy dedup --rm` moves the listed duplicates to `dedupDropped/`. Run `keploy dedup --restore` within 30 days to bring them back.

### On Kubernetes

Turn on **Dynamic deduplication** on the **Record config** step of the **Start Recording** dialog. Keploy removes duplicates during auto-replay. Removed test cases can't be restored.

- **Java**: change nothing in your app. Keploy adds its coverage agent to the replay pod. Don't add `keploy-sdk.jar` or a JaCoCo agent to your image. The app must be compiled for Java 26 or below (Java 27 from k8s-proxy 3.9.0).
- **Go**: build the image as in [For Golang Applications](#for-golang-applications), with `-cover -covermode=atomic`. Your admin sets `dedupCoverage.language: go` in the k8s-proxy Helm values. The setting is for the whole installation: Java or Go.

## Related

- [Static Deduplication](/docs/keploy-cloud/static-deduplication/) — drop duplicate shapes at record time.
- [Auto Test Generation](/docs/keploy-cloud/auto-test-generation/) — generate tests from an OpenAPI schema.
- [Cloud Replay Command Reference](/docs/keploy-cloud/cloud-replay/) — replay with the `--dedup` flag.
- [LLM Workflow (Smart Tests)](/docs/keploy-cloud/smart-set-agent/) — deduplicated smart-set workflow.
