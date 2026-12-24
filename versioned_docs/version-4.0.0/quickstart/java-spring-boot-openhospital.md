---
id: openhospital
title: Keploy with OpenHospital
sidebar_label: OpenHospital
description: Record test cases and mocks for the OpenHospital Spring Boot API by using its React UI, then replay them with Keploy.
tags:
  - java
  - spring-jpa
  - springboot
  - React
  - java-framework
  - mysql
  - mariadb
  - openhospital
  - quickstart
  - samples
  - examples
  - tutorial
keywords:
  - Jacoco
  - Maven
  - Springboot Framework
  - Mysql
  - MariaDB
  - SQL
  - Java
  - Test OpenHospital
  - Junit
  - React
---

import HowTo from '@site/src/components/HowTo';

<HowTo
name="Keploy with OpenHospital: record and replay tests with Keploy"
description="Build the OpenHospital core and API, run the API under Keploy, use the UI to capture API traffic, then replay the recorded test cases."
totalTime="PT30M"
estimatedCost={{currency: "USD", value: "0"}}
tools={["Keploy CLI", "Docker", "JDK 17", "Maven", "Node.js", "git"]}
visible={false}
steps={[
{
name: "Install Keploy",
text: "Install the Keploy CLI: on Linux or macOS (Apple silicon, or Intel from Keploy 3.9.23) with the install script from https://keploy.io/install.sh, or on Windows (x86-64) as keploy.exe from PowerShell (https://keploy.io/docs/installation/windows-installation/#option-1-run-keploy-natively).",
},
{
name: "Set up the core and the database",
text: "Clone keploy/openhospital-core, check out integration-with-keploy, build it with Maven and start the database with docker compose up -d.",
},
{
name: "Build the API",
text: "Clone keploy/openhospital-api, check out integration-with-keploy and build it with Maven.",
},
{
name: "Record API calls",
text: "Start the API under keploy record, then start the openhospital-ui and use it to send requests.",
},
{
name: "Replay tests",
text: "Run keploy test with the same command and --delay 40 to replay the recorded test cases.",
},
]}
/>

import ProductTier from '@site/src/components/ProductTier';
import InstallReminder from '@site/src/components/InstallReminder';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

In this quickstart you record tests for the OpenHospital API by clicking through its web UI, then replay them with Keploy. The project has three parts: the core, the API and the UI. Keploy tests the backend, so you start the API under Keploy and run the UI as it is. It runs natively on Linux, macOS (Apple silicon, or Intel from Keploy 3.9.23) and Windows (x86-64).

<InstallReminder />

## Prerequisites

- JDK 17 or later
- Maven 3.8 or later
- Node.js 20 or later (for the UI only)
- Docker, for the database

## Set up the core and the database

```bash
git clone https://github.com/keploy/openhospital-core
cd openhospital-core/
git checkout integration-with-keploy
mvn clean install -DskipTests=true
docker compose up -d
```

`docker compose up` builds a MariaDB (MySQL-compatible) database image locally from `Dockerfile-ohdb`, using the values in the `.env` file. If the first run fails while the database is being initialised (for example with `ERROR 1064`), run `docker compose up -d` again. The issue should not occur the second time.

## Build the API

```bash
cd ..
git clone https://github.com/keploy/openhospital-api
cd openhospital-api/
git checkout integration-with-keploy
mvn clean install -DskipTests=true
```

## Record test cases {#instructions-for-starting-using-binary}

From the `openhospital-api` folder, start the API under Keploy:

```bash
keploy record -c 'java -cp "target/openhospital-api-0.1.0.jar:rsc/:static/" org.springframework.boot.loader.launch.JarLauncher'
```

- **macOS:** use your JDK's own `java` rather than Apple's `/usr/bin/java`, which records nothing. Here and in `keploy test` below, replace `java` with `${JAVA_HOME:-$(/usr/libexec/java_home)}/bin/java` ([details](/docs/installation/macos-installation/#option-1-run-keploy-natively)).
- **Windows:** Java separates classpath entries with `;`, so use `-cp "target/openhospital-api-0.1.0.jar;rsc/;static/"`.
- **Linux:** Keploy asks for `sudo` itself when it needs it.

The API listens on port `8080`. Keep this terminal open while you use the UI.

## Use the UI to send requests

In a new terminal:

```bash
git clone https://github.com/keploy/openhospital-ui
cd openhospital-ui/
git checkout integration-with-keploy
npm install
npm start
```

The UI opens on port `3000`. Log in with username `admin` and password `admin`.

<img src="https://keploy-devrel.s3.us-west-2.amazonaws.com/docs/webp-s3/img/openhospital-ui.webp" alt="OpenHospital UI after login" width="100%" style={{ borderRadius: '5px' }} />

Click through a few screens of the UI. Each API call the UI makes is saved as a test in `keploy/test-set-0/tests/`, and the database queries go to `keploy/test-set-0/mocks.yaml`. When you are done, press `Ctrl+C` in the Keploy terminal to stop recording.

## Replay the tests

The database and the UI do not need to be running, because Keploy replays the recorded mocks.

```bash
keploy test -c 'java -cp "target/openhospital-api-0.1.0.jar:rsc/:static/" org.springframework.boot.loader.launch.JarLauncher' --delay 40
```

`--delay 40` gives the API 40 seconds to start before Keploy sends the first test. Raise it if your machine starts the API more slowly. Keploy prints a test run summary with the number of tests that passed.

## Related

- [Sample Java Apps](/docs/quickstart/java-springboot-filter/): browse more Java samples.
- [Keploy Integration with PetClinic App](/docs/quickstart/pet-clinic/): Spring Boot with Postgres.
- [Sample Rest API with Spring-Boot and MongoDB](/docs/quickstart/java-spring-boot-mongo/): Spring Boot with MongoDB.
- [Sample REST API with Spring-Boot and XML](/docs/quickstart/java-spring-boot-xml/): Spring Boot serving XML.
