---
id: samples-mysql
title: Mux MySQL Sample Application
sidebar_label: Mux + MySQL
description: Record and replay API tests for a Go Gorilla/Mux URL shortener backed by MySQL using Keploy, with MySQL calls captured as mocks.
tags:
  - go
  - quickstart
  - samples
  - examples
  - tutorial
  - mysql
  - sql
  - mux-framework
keywords:
  - Mux Framework
  - MySQL
  - Golang
  - API Test generator
  - Auto Testcase generation
---

import HowTo from '@site/src/components/HowTo';

<HowTo
name="Mux MySQL Sample Application: record and replay tests with Keploy"
description="Clone the sample app, run it under Keploy to capture API traffic, then replay the recorded test cases."
totalTime="PT10M"
estimatedCost={{currency: "USD", value: "0"}}
tools={["Keploy CLI", "Docker", "Go", "git"]}
visible={false}
steps={[
{
name: "Install Keploy",
text: "Install the Keploy CLI: on Linux or macOS (Apple silicon, or Intel from Keploy 3.9.23) with the install script from https://keploy.io/install.sh, or on Windows (x86-64) as keploy.exe from PowerShell (https://keploy.io/docs/installation/windows-installation/#option-1-run-keploy-natively). The app runs natively on Linux, macOS and Windows.",
},
{
name: "Clone the sample app",
text: "Clone keploy/samples-go and cd into mux-mysql.",
},
{
name: "Start MySQL",
text: "Start MySQL in Docker and wait until it is ready for connections on port 3306.",
},
{
name: "Record API calls",
text: "Run keploy record -c \"./main\" and call POST /create and GET /links/1 with curl.",
},
{
name: "Replay tests",
text: "Run keploy test -c \"./main\" --delay 10 to replay the recorded test cases with MySQL mocked.",
},
]}
/>

import InstallReminder from '@site/src/components/InstallReminder';
import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

In this quickstart you record and replay tests for a URL shortener built with [Mux](https://github.com/gorilla/mux) and MySQL. Keploy saves each API call as a test and each MySQL query as a mock, so the replay runs without a database. You can run the app in Docker or natively on Linux, macOS (Apple silicon, or Intel from Keploy 3.9.23) and Windows (x86-64).

<InstallReminder />

## Prerequisites

- Docker (MySQL runs in a container on both paths)
- Go, for the native path

## Clone the sample app

```bash
git clone https://github.com/keploy/samples-go.git && cd samples-go/mux-mysql
go mod download
```

## Run with Docker {#using-docker-}

### Start MySQL

Create the `keploy-network` Docker network that both containers use, then start MySQL on it:

```bash
docker network create keploy-network
docker run -p 3306:3306 --rm --name mysql --network keploy-network -e MYSQL_ROOT_PASSWORD=my-secret-pw -d mysql:latest
```

MySQL can take several minutes to start on its first run. Wait until `docker logs mysql` shows `ready for connections` with `port: 3306` (the earlier `port: 0` line is MySQL's temporary init server) before you go on.

### Record test cases

Build the app image, then start it under Keploy:

```bash
docker build -t url-short .
keploy record -c "docker run -p 8080:8080 --name urlshort --rm --network keploy-network url-short:latest"
```

### Send requests

In a second terminal, create a short link and list all links:

```bash
curl --request POST \
  --url http://localhost:8080/create \
  --header 'content-type: application/json' \
  --data '{"link": "https://github.com"}'

curl http://localhost:8080/all
```

`POST /create` returns:

```output
{
  "message": "Converted",
  "link": "http://localhost:8080/links/1",
  "status": true
}
```

Keploy writes each call to `keploy/test-set-0/tests/<name>.yaml` and the MySQL traffic to `keploy/test-set-0/mocks.yaml`. Press `Ctrl+C` to stop recording.

### Replay the tests

Run this from the project folder (not from inside `keploy/`):

```bash
keploy test -c "docker run -p 8080:8080 --name urlshort --rm --network keploy-network url-short:latest" --delay 10
```

Keploy replays both requests and answers the app's MySQL queries from the mocks. It prints a test run summary with the number of tests that passed.

## Run natively {#running-app-locally-on-linuxwsl-}

The app runs on your machine and only MySQL runs in Docker.

### Start MySQL

```bash
docker run -p 3306:3306 --rm --name mysql -e MYSQL_ROOT_PASSWORD=my-secret-pw -d mysql:latest
```

As above, wait until `docker logs mysql` shows `ready for connections` with `port: 3306`. The first start can take several minutes.

### Build the app

```bash
export ConnectionString="root:my-secret-pw@tcp(localhost:3306)/mysql"
go build -o main
```

On Windows (PowerShell), set the variable with `$env:ConnectionString="root:my-secret-pw@tcp(localhost:3306)/mysql"`, build with `go build -o main.exe`, and use `.\main.exe` in place of `./main` below.

### Record test cases

```bash
keploy record -c "./main"
```

On Linux, Keploy asks for `sudo` itself when it needs it. On macOS and Windows no `sudo` is needed.

### Send requests

In a second terminal:

```bash
curl --request POST \
  --url http://localhost:8080/create \
  --header 'content-type: application/json' \
  --data '{"link": "https://google.com"}'

curl -i http://localhost:8080/links/1
```

`POST /create` returns `{"message":"Converted","link":"http://localhost:8080/links/1","status":true}`, and `GET /links/1` returns a `307 Temporary Redirect` to the original URL.

Keploy saves the two tests (`post-create-1` and `get-links-by-id-1`) in `keploy/test-set-0/tests/` and the MySQL calls in `keploy/test-set-0/mocks.yaml`. Press `Ctrl+C` to stop recording.

### Replay the tests

```bash
keploy test -c "./main" --delay 10
```

Keploy answers the app's MySQL queries from `mocks.yaml`. A run on macOS with Keploy 3.9.31 printed:

```output
Testrun passed for testcase with id: "post-create-1"
Testrun passed for testcase with id: "get-links-by-id-1"
  TESTRUN SUMMARY. For test-set: "test-set-0"
        Total tests:        2
        Total test passed:  2
        Total test failed:  0
```

## Related

- [Sample Golang Apps](/docs/quickstart/golang-filter/): browse more Go samples.
- [Sample Product Catalog App (Golang)](/docs/quickstart/samples-mux/): Mux with Postgres.
- [Sample CRUD App (Golang)](/docs/quickstart/samples-fasthttp/): another Go SQL app.
- [Echo SQL Sample Application](/docs/quickstart/samples-echo/): another Go SQL sample.
