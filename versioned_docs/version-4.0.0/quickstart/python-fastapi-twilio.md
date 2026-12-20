---
id: samples-fastapi-twilio
title: Sample SMS Sending App
sidebar_label: FastAPI + Twilio
description: Record and replay tests for a FastAPI app that sends SMS through Twilio, with the Twilio API calls captured as Keploy mocks.
tags:
  - python
  - quickstart
  - samples
  - examples
  - tutorial
  - python-framework
  - fast-api-framework
  - sms
  - twilio
keywords:
  - FastAPI Framework
  - Twilio
  - SMS
  - Python
  - API Test generator
  - Auto case generation
---

import HowTo from '@site/src/components/HowTo';

<HowTo
name="Sample SMS Sending App: record and replay tests with Keploy"
description="Clone the sample app, run it under Keploy to capture API traffic and Twilio calls, then replay the recorded test cases."
totalTime="PT10M"
estimatedCost={{currency: "USD", value: "0"}}
tools={["Keploy CLI", "Python 3.11", "Docker", "git"]}
visible={false}
steps={[
{
name: "Install Keploy",
text: "Install the Keploy CLI: on Linux or macOS (Apple silicon, or Intel from Keploy 3.9.23) with the install script from https://keploy.io/install.sh, or on Windows (x86-64) as keploy.exe from PowerShell (https://keploy.io/docs/installation/windows-installation/#option-1-run-keploy-natively). The app runs natively on Linux, macOS and Windows.",
},
{
name: "Clone the sample app",
text: "Clone keploy/samples-python, cd into fastapi-twilio and fill in .env with your Twilio credentials.",
},
{
name: "Record API calls",
text: "Run keploy record -c \".venv/bin/uvicorn main:app\" (without --reload) and send POST /send-sms/ requests with curl.",
},
{
name: "Replay tests",
text: "Run keploy test -c \".venv/bin/uvicorn main:app\" --delay 10 to replay the recorded test cases with Twilio mocked.",
},
]}
/>

import InstallReminder from '@site/src/components/InstallReminder';
import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

In this quickstart you record and replay tests for a FastAPI app that sends SMS through Twilio. Keploy saves each API call as a test and each call to the Twilio API as a mock, so the replay never contacts Twilio. You can run the app in Docker or natively on Linux, macOS (Apple silicon, or Intel from Keploy 3.9.23) and Windows (x86-64).

<InstallReminder />

## Prerequisites

- A Twilio account (Account SID, Auth Token and a Twilio phone number) for real SMS. Without one you can still follow along: see the note below.
- Docker for the Docker path, or Python 3.11 for the native path

## Clone the sample app

```bash
git clone https://github.com/keploy/samples-python.git && cd samples-python/fastapi-twilio
```

## Add your Twilio credentials

Sign in to the Twilio Console, copy your Account SID, Auth Token and phone number, and put them in the `.env` file in this folder.

:::note No Twilio account?
If you leave the placeholder values in `.env`, the app still calls Twilio, gets an error back, and responds with `{"message":"Failed to send SMS. Please check the provided phone number."}`. Keploy records that call as a mock, so you can still record and replay the tests.
:::

## Run with Docker {#using-docker-compose-}

### Record test cases

Create the `keploy-network` Docker network, build the image, and start the app under Keploy:

```bash
docker network create keploy-network
docker build -t fastapi-twilio:1.0 .
keploy record -c "docker run -p 8000:8000 --rm --name fastapi-twilio --network keploy-network fastapi-twilio:1.0"
```

### Send requests

In a second terminal, send two SMS requests. In the first, replace `YOUR_REGISTERED_PERSONAL_PHONE_NUMBER` with the number you verified in Twilio. In the second, use any wrong number:

```bash
curl --location 'http://127.0.0.1:8000/send-sms/' \
  --header 'Content-Type: application/json' \
  --data '{"Body": "Test message", "To": "YOUR_REGISTERED_PERSONAL_PHONE_NUMBER"}'

curl --location 'http://127.0.0.1:8000/send-sms/' \
  --header 'Content-Type: application/json' \
  --data '{"Body": "Test message", "To": "SOME_WRONG_PHONE_NUMBER"}'
```

Keploy writes each request to `keploy/test-set-0/tests/<name>.yaml` and the Twilio calls to `keploy/test-set-0/mocks.yaml`. Press `Ctrl+C` to stop recording.

### Replay the tests

```bash
keploy test -c "docker run -p 8000:8000 --rm --name fastapi-twilio --network keploy-network fastapi-twilio:1.0" --delay 10
```

`--delay` is the number of seconds Keploy waits for the app to start before it sends the first test. Keploy prints a test run summary with the number of tests that passed.

## Run natively {#running-app-locally-on-linuxwsl-}

### Install the dependencies

Use Python 3.11: newer versions such as 3.13 cannot build some of the pinned dependencies. Create a virtual environment and install the requirements into it:

```bash
python3.11 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

On macOS, build the virtual environment on a Homebrew or uv Python. Apple's `/usr/bin/python3` and pyenv shims drop Keploy's instrumentation ([details](/docs/installation/macos-installation/#option-1-run-keploy-natively)).

### Record test cases

```bash
keploy record -c ".venv/bin/uvicorn main:app"
```

:::warning Do not use `--reload`
With `uvicorn --reload`, Keploy doesn't capture the app's port and records 0 tests. Run uvicorn without `--reload` when you record and replay.
:::

On Linux, Keploy asks for `sudo` itself when it needs it.

### Send requests

In a second terminal, send the same two requests as in the Docker section:

```bash
curl --location 'http://127.0.0.1:8000/send-sms/' \
  --header 'Content-Type: application/json' \
  --data '{"Body": "Test message", "To": "YOUR_REGISTERED_PERSONAL_PHONE_NUMBER"}'

curl --location 'http://127.0.0.1:8000/send-sms/' \
  --header 'Content-Type: application/json' \
  --data '{"Body": "Test message", "To": "SOME_WRONG_PHONE_NUMBER"}'
```

Keploy saves the tests `post-send-sms-1` and `post-send-sms-2` in `keploy/test-set-0/tests/` and the Twilio calls in `keploy/test-set-0/mocks.yaml`. Press `Ctrl+C` to stop recording.

### Replay the tests

```bash
keploy test -c ".venv/bin/uvicorn main:app" --delay 10
```

Keploy answers the Twilio calls from `mocks.yaml`. A run on macOS with Keploy 3.9.31 (placeholder Twilio credentials) printed:

```output
Testrun passed for testcase with id: "post-send-sms-1"
Testrun passed for testcase with id: "post-send-sms-2"
  TESTRUN SUMMARY. For test-set: "test-set-0"
        Total tests:        2
        Total test passed:  2
        Total test failed:  0
```

To experiment, edit the Twilio response in `mocks.yaml` or a request in a test file, then run `keploy test` again with `--useLocalMock`. Without that flag, a signed-in `keploy test` downloads the registry's copy of the mocks over your edit. See [Keep your edit when you're signed in](/docs/running-keploy/custom-mocks/#keep-your-edit-when-youre-signed-in).

## Related

- [Sample Python Apps](/docs/quickstart/python-filter/): browse more Python Keploy samples.
- [Sample Student Data CRUD App](/docs/quickstart/samples-fastapi/): another FastAPI sample app.
- [Sample Task Creation CRUD App](/docs/quickstart/samples-flask/): Python Flask CRUD sample.
- [Sample User Data CRUD App (Django)](/docs/quickstart/samples-django/): Python Django CRUD sample.
