---
id: java-spring-boot-xml
title: Sample REST API with Spring-Boot and XML
sidebar_label: XML API App
description: Record and replay tests for a Spring Boot REST API that serves XML responses, using Keploy.
tags:
  - java
  - spring-boot
  - xml
  - quickstart
  - samples
  - examples
  - tutorial
  - restful-api
keywords:
  - XML
  - Maven
  - Springboot Framework
  - REST API
  - Java
  - API Test generator
  - Auto Testcase generation
  - JAXB
---

import HowTo from '@site/src/components/HowTo';

<HowTo
name="Sample REST API with Spring-Boot and XML: record and replay tests with Keploy"
description="Build the sample app, run it under Keploy to capture API traffic, then replay the recorded test cases."
totalTime="PT10M"
estimatedCost={{currency: "USD", value: "0"}}
tools={["Keploy CLI", "Java 17", "Maven", "git"]}
visible={false}
steps={[
{
name: "Install Keploy",
text: "Install the Keploy CLI: on Linux or macOS (Apple silicon, or Intel from Keploy 3.9.23) with the install script from https://keploy.io/install.sh, or on Windows (x86-64) as keploy.exe from PowerShell (https://keploy.io/docs/installation/windows-installation/#option-1-run-keploy-natively). The app runs natively on Linux, macOS and Windows.",
},
{
name: "Clone and build the sample app",
text: "Clone keploy/samples-java, cd into spring-boot-xml/naive-spring-boot and run mvn clean install.",
},
{
name: "Record API calls",
text: "Run keploy record -c \"java -jar target/XML-0.0.1-SNAPSHOT.jar\" and call /api/user, /api/users and /api/people with curl.",
},
{
name: "Replay tests",
text: "Run keploy test -c \"java -jar target/XML-0.0.1-SNAPSHOT.jar\" --delay 10 to replay the recorded test cases.",
},
]}
/>

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

In this quickstart you record and replay tests for a small Spring Boot API that returns XML (serialized with JAXB). It runs natively on Linux, macOS (Apple silicon, or Intel from Keploy 3.9.23) and Windows (x86-64).

import InstallReminder from '@site/src/components/InstallReminder';

<InstallReminder />

## Prerequisites

- Java 17, with `JAVA_HOME` set
- Maven

## Clone and build the app

```bash
git clone https://github.com/keploy/samples-java.git
cd samples-java/spring-boot-xml/naive-spring-boot
mvn clean install
```

The build creates `target/XML-0.0.1-SNAPSHOT.jar`.

## Record test cases

```bash
keploy record -c "java -jar target/XML-0.0.1-SNAPSHOT.jar"
```

On macOS, use your JDK's own `java` rather than Apple's `/usr/bin/java`, which records nothing. Use it here and in `keploy test` below: `keploy record -c "${JAVA_HOME:-$(/usr/libexec/java_home)}/bin/java -jar target/XML-0.0.1-SNAPSHOT.jar"` ([details](/docs/installation/macos-installation/#option-1-run-keploy-natively)). On Linux, Keploy asks for `sudo` itself when it needs it.

## Send requests

The app listens on port `8080`. In a second terminal, call each endpoint:

```bash
curl -H "Accept: application/xml" http://localhost:8080/api/user
curl -H "Accept: application/xml" http://localhost:8080/api/users
curl -H "Accept: application/xml" http://localhost:8080/api/people
```

`GET /api/user` returns:

```xml
<?xml version="1.0" encoding="UTF-8" standalone="yes"?><User><name>John Doe</name><age>30</age><mobile>0101233333</mobile></User>
```

Keploy saves one test per request in `keploy/test-set-0/tests/`, named after the route, for example `get-api-user-1.yaml`. No `mocks.yaml` is created for this sample: the app makes no outbound calls (no database or external API), so there is nothing to mock.

Press `Ctrl+C` to stop recording.

## Replay the tests

```bash
keploy test -c "java -jar target/XML-0.0.1-SNAPSHOT.jar" --delay 10
```

Keploy starts the app, sends the recorded requests and compares the responses. A run on macOS with Keploy 3.9.31 that recorded four requests ended with:

```output
  TESTRUN SUMMARY. For test-set: "test-set-0"
        Total tests:        4
        Total test passed:  4
        Total test failed:  0
```

The report is in `keploy/reports`. If a field changes on every run (a date header, for example), add it to `globalNoise` in `keploy.yml`: see [Global noise](/docs/running-keploy/configuration-file/#ignore-noisy-fields).

## Related

- [Sample Java Apps](/docs/quickstart/java-springboot-filter/): browse more Java samples.
- [Sample Rest API with Spring-Boot and MongoDB](/docs/quickstart/java-spring-boot-mongo/): Spring Boot with MongoDB.
- [Keploy Integration with PetClinic App](/docs/quickstart/pet-clinic/): Spring Boot with Postgres.
- [Employee Manager App](/docs/quickstart/samples-java/): Spring Boot with Postgres.
