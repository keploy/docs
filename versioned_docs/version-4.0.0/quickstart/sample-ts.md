---
id: samples-typescript
title: Typescript Sample Application
sidebar_label: Typescript - Nhost
description: Record and replay tests for a TypeScript Express app that uses an Nhost (Hasura GraphQL) backend, using Keploy.
tags:
  - Typescript
  - Nhost
keywords:
  - Typescript
  - Nhost
  - API Test generator
  - Auto Testcase generation
---

import HowTo from '@site/src/components/HowTo';

<HowTo
name="Typescript Sample Application: record and replay tests with Keploy"
description="Clone the sample app, run it under Keploy to capture API traffic, then replay the recorded test cases."
totalTime="PT15M"
estimatedCost={{currency: "USD", value: "0"}}
tools={["Keploy CLI", "Node.js", "Docker", "git"]}
visible={false}
steps={[
{
name: "Install Keploy",
text: "Install the Keploy CLI: on Linux or macOS (Apple silicon, or Intel from Keploy 3.9.23) with the install script from https://keploy.io/install.sh, or on Windows (x86-64) as keploy.exe from PowerShell (https://keploy.io/docs/installation/windows-installation/#option-1-run-keploy-natively). The app runs natively on Linux, macOS and Windows.",
},
{
name: "Clone the sample app",
text: "Clone keploy/samples-typescript, cd into ts-nhost, run npm install, and copy .env.sample to .env with your Nhost values.",
},
{
name: "Record API calls",
text: "Run keploy record -c \"npx ts-node src/app.ts\" and call /users with curl.",
},
{
name: "Replay tests",
text: "Run keploy test -c \"npx ts-node src/app.ts\" --delay 10 to replay the recorded test cases.",
},
]}
/>

import InstallReminder from '@site/src/components/InstallReminder';
import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

In this quickstart you record and replay tests for a TypeScript Express app whose data lives in [Nhost](https://nhost.io) (Hasura GraphQL). Keploy saves each API call as a test and each GraphQL call as a mock. You can run the app natively on Linux, macOS (Apple silicon, or Intel from Keploy 3.9.23) and Windows (x86-64), or in Docker.

<InstallReminder />

## Prerequisites

- Node.js and npm
- An Nhost project (free sign-up), for real responses
- Docker, for the Docker path

## Clone the sample app

```bash
git clone https://github.com/keploy/samples-typescript && cd samples-typescript/ts-nhost
npm install
```

## Create the .env file

Copy the sample file:

```bash
cp .env.sample .env
```

Then fill in `HASURA_ADMIN_SECRET` and `GRAPHQL_ENDPOINT`:

1. Sign in to Nhost and create a project.
2. Open the Hasura Console for the project. Save the admin secret before you go on.
3. Copy the `x-hasura-admin-secret` value into `HASURA_ADMIN_SECRET` and the GraphQL endpoint into `GRAPHQL_ENDPOINT`.

The app does not start without `GRAPHQL_ENDPOINT`. If you set it to a placeholder URL instead of a real Nhost project, the app starts but every request returns an error response (for example `{"error":"Internal Server Error"}`). Keploy still records and replays those calls.

The repo already includes a recorded test set, `keploy/test-set-1`. `keploy test` replays it together with the tests you record.

## Run natively {#running-natively-on-linuxwsl}

### Record test cases

```bash
keploy record -c "npx ts-node src/app.ts"
```

On Linux, Keploy asks for `sudo` itself when it needs it. `ts-node` can take over a minute to start; wait until the app is listening on port `3000`.

### Send requests

In a second terminal, create a user and list users:

```bash
curl --request POST \
  --url http://localhost:3000/users \
  --header 'Content-Type: application/json' \
  --data '{"email": "a@gmail.com", "password": "123456789", "locale": "en", "displayName": "A"}'

curl http://localhost:3000/users
```

To delete a user, use an `id` from the list:

```bash
curl --request DELETE --url http://localhost:3000/users/USER_ID
```

Replace `USER_ID` with a user `id` from the list.

Keploy saves your requests in a new test set (for example `keploy/test-set-2/tests/`) with the GraphQL calls in that test set's `mocks.yaml`. Press `Ctrl+C` to stop recording.

### Replay the tests

```bash
keploy test -c "npx ts-node src/app.ts" --delay 10
```

A run on macOS with Keploy 3.9.31, with a placeholder `GRAPHQL_ENDPOINT` and two recorded requests, ended with:

```output
        Total tests: 10
        Total test passed: 10
        Total test failed: 0
        Test Suite Name         Total Test      Passed          Failed          Time Taken
        "test-set-1"            8               8               0               "1.33 min"
        "test-set-2"            2               2               0               "1.51 min"
```

## Run with Docker {#running-the-app-using-docker}

Clone the app and create `.env` as above first.

### Record test cases

The `docker-compose.yml` attaches the app to an external `keploy-network`, so create it once, then start the app under Keploy:

```bash
docker network create keploy-network
keploy record -c "docker compose up" --container-name "ts-nhost"
```

### Send requests

Send the same `curl` requests as in the native section. Press `Ctrl+C` to stop recording.

### Replay the tests

```bash
keploy test -c "docker compose up" --container-name "ts-nhost" --delay 10
```

Keploy prints a test run summary for each test set with the number of tests that passed.

## Related

- [Node.js Express Mongoose Sample](/docs/quickstart/samples-nodejs/): a related Node/JS sample.
- [BunJS Sample Application](/docs/quickstart/samples-bunjs/): TypeScript-friendly Bun runtime.
- [Sample JavaScript Apps](/docs/quickstart/javascript-filter/): browse all JS/TS quickstarts.
