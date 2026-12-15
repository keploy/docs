---
id: windows
title: Record and replay an HTTPS app on Windows
sidebar_label: Windows
pagination_label: Windows
description: "Record a Java or .NET app's HTTPS and dependency traffic passively on Windows without routing the app through a proxy or installing a certificate, then replay it offline."
tags:
  - windows
  - java
  - dotnet
  - csharp
  - tls
  - https
keywords:
  - keploy windows https
  - keploy windows tls
  - record https windows
  - replay https windows
  - spring boot https
  - java
  - asp.net core https
  - dotnet
---

import ProductTier from '@site/src/components/ProductTier';

<ProductTier tiers="Free, Teams, Scale, Enterprise" />

Record a Java or .NET app's local traffic passively on your Windows PC, then replay it as tests with its external APIs and databases switched off. Recording routes none of the app's connections through a proxy and adds no certificate to Windows or your JDK.

Pick your runtime:

- **[Java (Spring Boot)](#java-spring-boot):** Keploy 3.13.1 or later
- **[.NET (ASP.NET Core)](#net-aspnet-core):** Keploy 3.13.1 or later

Both walkthroughs use the same Orders app, which uses HTTPS both ways:

- **Incoming:** it serves HTTPS on `https://localhost:8443`.
- **Outgoing:** it prices each order with today's exchange rate, which it gets from a public API over HTTPS.

:::note For local testing

This walkthrough is for testing on your own machine. To record production traffic, use Keploy's [live recording agents](/docs/traffic-replay/quickstart/kubernetes/) through k8s-proxy: they come with complete orchestration.

:::

## Java (Spring Boot) {#java-spring-boot}

The Java app is [Orders](https://github.com/keploy/samples-java/tree/main/spring-boot-https-orders), a small Spring Boot sample that serves HTTPS and calls the exchange-rate API with the JDK's `HttpClient`.

### What you need

- Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on an x64 PC, running 64-bit apps (on Windows on Arm, use [WSL](/docs/installation/windows-installation/#option-2-install-keploy-with-wsl))
- Keploy 3.13.1 or later, [installed natively](/docs/installation/windows-installation/#option-1-run-keploy-natively)
- Java 8 or later for your own apps (JDK 21 to build this Spring Boot 4 sample), with `java` and `keytool` on your `Path`
- Git

Run every command in an ordinary PowerShell window. You don't need Administrator.

### Get the sample app

```powershell
git clone https://github.com/keploy/samples-java.git
cd samples-java\spring-boot-https-orders
```

### Make the app's certificate

The app needs a certificate to serve HTTPS. Make one for `localhost`:

```powershell
keytool -genkeypair -alias orders -keyalg RSA -dname CN=localhost -ext SAN=dns:localhost -validity 365 -keystore orders-dev.p12 -storepass changeit
```

Then export its certificate in PEM format (`orders-dev.pem`, gitignored). `curl.exe` uses it in the steps below to check that you're talking to your app:

```powershell
keytool -exportcert -rfc -alias orders -keystore orders-dev.p12 -storepass changeit -file orders-dev.pem
```

### Build the app

```powershell
.\mvnw.cmd -q package
```

### Record

1. Start the app through Keploy:

   ```powershell
   keploy record -c "java -jar target\orders.jar" --disableAutoReplay
   ```

   `--disableAutoReplay` skips the replay that runs when you stop recording: you run it yourself [below](#replay).

   The first time, Keploy opens your browser to sign in (in a headless or SSH shell, use `--manual-login` or `KEPLOY_API_KEY`; in CI, set `KEPLOY_API_KEY` — see [Windows installation](/docs/installation/windows-installation/)). Wait for the app to log `Started OrdersApplication`.

2. Open a second PowerShell window in the same folder. Place two orders, and read one back:

   ```powershell
   curl.exe --cacert orders-dev.pem https://localhost:8443/orders -H "Content-Type: application/json" -d "@requests/keyboard-eur.json"
   curl.exe --cacert orders-dev.pem https://localhost:8443/orders -H "Content-Type: application/json" -d "@requests/monitor-gbp.json"
   curl.exe --cacert orders-dev.pem https://localhost:8443/orders/1
   ```

   The app answers with each order, at today's rates:

   ```json
   {"id":1,"item":"keyboard","quantity":2,"totalUsd":98.00,"currency":"EUR","rate":0.925379,"total":90.69}
   {"id":2,"item":"monitor","quantity":1,"totalUsd":189.00,"currency":"GBP","rate":0.770878,"total":145.70}
   {"id":1,"item":"keyboard","quantity":2,"totalUsd":98.00,"currency":"EUR","rate":0.925379,"total":90.69}
   ```

   In the first window, Keploy logs each request as it becomes a test:

   ```text
   🟠 Keploy has captured test cases for the user's application.  {..., "testcase name": "post-orders-1"}
   🟠 Keploy has captured test cases for the user's application.  {..., "testcase name": "post-orders-2"}
   🟠 Keploy has captured test cases for the user's application.  {..., "testcase name": "get-orders-by-id-1"}
   ```

3. Press **Ctrl+C** in the first window to stop recording. Keploy forwards Ctrl+C directly to the JVM inside its own pseudo console so the app shuts down cleanly.

Keploy saved the recording in the `keploy` folder:

```text
keploy\test-set-0\
    tests\post-orders-1.yaml         the requests to your app, and its answers
    tests\post-orders-2.yaml
    tests\get-orders-by-id-1.yaml
    mocks.yaml                       the calls your app made to the exchange-rate API
```

Both sides of the HTTPS traffic are there. Here's part of `post-orders-1.yaml`, a request to your app:

<!-- prettier-ignore -->
```yaml
spec:
    req:
        method: POST
        url: https://localhost:8443/orders
        body: '{"item": "keyboard", "quantity": 2, "currency": "EUR"}'
    resp:
        status_code: 201
        body: '{"id":1,"item":"keyboard","quantity":2,"totalUsd":98.00,"currency":"EUR","rate":0.925379,"total":90.69}'
```

And part of `mocks.yaml`, a call your app made:

```yaml
kind: Http2
spec:
  req:
    method: GET
    url: /v6/latest/USD
    authority: open.er-api.com
    scheme: https
  resp:
    status_code: 200
```

### Replay {#replay}

```powershell
keploy test -c "java -jar target\orders.jar"
```

Keploy starts the app again, sends it the recorded requests over HTTPS, and compares each answer with the recorded one. Keploy verifies through Windows that the HTTPS connection belongs to the app it launched and trusts its certificate automatically. When the app asks for an exchange rate, Keploy answers from the recording, so the real API takes no part.

All three tests pass:

```text
Testrun passed for testcase with id: "post-orders-1"
Testrun passed for testcase with id: "post-orders-2"
Testrun passed for testcase with id: "get-orders-by-id-1"
 <=========================================>
  TESTRUN SUMMARY. For test-set: "test-set-0"
        Total tests:        3
        Total test passed:  3
        Total test failed:  0
```

## .NET (ASP.NET Core) {#net-aspnet-core}

The .NET app is [Orders](https://github.com/keploy/samples-csharp/tree/main/aspnet-https-orders), a small ASP.NET Core 8 sample that serves HTTPS with Kestrel and calls the exchange-rate API with .NET's `HttpClient`.

### What you need {#net-what-you-need}

- Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later on an x64 PC, running 64-bit apps (on Windows on Arm, use [WSL](/docs/installation/windows-installation/#option-2-install-keploy-with-wsl))
- Keploy 3.13.1 or later, [installed natively](/docs/installation/windows-installation/#option-1-run-keploy-natively)
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) to build this ASP.NET Core 8 sample (.NET 6 or later for your own apps), with `dotnet` on your `Path`
- Git

Run every command in an ordinary PowerShell window. You don't need Administrator.

### Get the sample app {#net-get-the-sample-app}

```powershell
git clone https://github.com/keploy/samples-csharp.git
cd samples-csharp\aspnet-https-orders
```

### Make the app's certificate {#net-make-the-apps-certificate}

The app needs a certificate to serve HTTPS. Export a development certificate for `localhost` (no `--trust` and no Administrator needed):

```powershell
dotnet dev-certs https -ep orders-dev.pfx -p changeit
```

Then export its public certificate from `orders-dev.pfx` in PEM format (`orders-dev.pem`, gitignored). `curl.exe` uses `orders-dev.pem` in the steps below to check that you're talking to your app:

```powershell
$cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2("$PWD\orders-dev.pfx", "changeit")
"-----BEGIN CERTIFICATE-----`r`n$([Convert]::ToBase64String($cert.RawData, 'InsertLineBreaks'))`r`n-----END CERTIFICATE-----" | Set-Content -Encoding Ascii orders-dev.pem
```

### Build the app {#net-build-the-app}

```powershell
dotnet build -c Release --nologo
```

### Record {#net-record}

1. Start the app through Keploy:

   ```powershell
   keploy record -c "dotnet bin\Release\net8.0\Orders.dll" --disableAutoReplay
   ```

   `--disableAutoReplay` skips the replay that runs when you stop recording: you run it yourself [below](#net-replay).

   The first time, Keploy opens your browser to sign in (in a headless or SSH shell, use `--manual-login` or `KEPLOY_API_KEY`; in CI, set `KEPLOY_API_KEY` — see [Windows installation](/docs/installation/windows-installation/)). Wait for the app to log `Now listening on: https://localhost:8443` and `Application started`.

2. Open a second PowerShell window in the same folder. Place two orders, and read one back:

   ```powershell
   curl.exe --cacert orders-dev.pem https://localhost:8443/orders -H "Content-Type: application/json" -d "@requests/keyboard-eur.json"
   curl.exe --cacert orders-dev.pem https://localhost:8443/orders -H "Content-Type: application/json" -d "@requests/monitor-gbp.json"
   curl.exe --cacert orders-dev.pem https://localhost:8443/orders/1
   ```

   The app answers with each order, at today's rates:

   ```json
   {"id":1,"item":"keyboard","quantity":2,"totalUsd":98.00,"currency":"EUR","rate":0.925379,"total":90.69}
   {"id":2,"item":"monitor","quantity":1,"totalUsd":189.00,"currency":"GBP","rate":0.770878,"total":145.70}
   {"id":1,"item":"keyboard","quantity":2,"totalUsd":98.00,"currency":"EUR","rate":0.925379,"total":90.69}
   ```

   In the first window, Keploy logs each request as it becomes a test:

   ```text
   🟠 Keploy has captured test cases for the user's application.  {..., "testcase name": "post-orders-1"}
   🟠 Keploy has captured test cases for the user's application.  {..., "testcase name": "post-orders-2"}
   🟠 Keploy has captured test cases for the user's application.  {..., "testcase name": "get-orders-by-id-1"}
   ```

3. Press **Ctrl+C** in the first window to stop recording. Keploy forwards Ctrl+C directly to the app inside its own pseudo console so Kestrel shuts down cleanly.

Keploy saved the recording in the `keploy` folder:

```text
keploy\test-set-0\
    tests\post-orders-1.yaml         the requests to your app, and its answers
    tests\post-orders-2.yaml
    tests\get-orders-by-id-1.yaml
    mocks.yaml                       the calls your app made to the exchange-rate API
```

Both sides of the HTTPS traffic are there. Here's part of `post-orders-1.yaml`, a request to your app:

<!-- prettier-ignore -->
```yaml
spec:
    req:
        method: POST
        url: https://localhost:8443/orders
        body: '{"item": "keyboard", "quantity": 2, "currency": "EUR"}'
    resp:
        status_code: 201
        body: '{"id":1,"item":"keyboard","quantity":2,"totalUsd":98.00,"currency":"EUR","rate":0.925379,"total":90.69}'
```

And part of `mocks.yaml`, a call your app made:

```yaml
kind: Http2
spec:
  req:
    method: GET
    url: /v6/latest/USD
    authority: open.er-api.com
    scheme: https
  resp:
    status_code: 200
```

### Replay {#net-replay}

```powershell
keploy test -c "dotnet bin\Release\net8.0\Orders.dll"
```

Keploy starts the app again, sends it the recorded requests over HTTPS, and compares each answer with the recorded one. Keploy verifies through Windows that the HTTPS connection belongs to the app it launched and trusts its certificate automatically. When the app asks for an exchange rate, Keploy answers from the recording, so the real API takes no part.

All three tests pass:

```text
Testrun passed for testcase with id: "post-orders-1"
Testrun passed for testcase with id: "post-orders-2"
Testrun passed for testcase with id: "get-orders-by-id-1"
 <=========================================>
  TESTRUN SUMMARY. For test-set: "test-set-0"
        Total tests:        3
        Total test passed:  3
        Total test failed:  0
```

## What's captured

When you record a Java (Java 8 or later) or .NET (.NET 6 or later) app natively on Windows with Keploy 3.13.1 or later, Keploy captures both incoming requests and outgoing dependencies into YAML test cases and mocks:

- **Incoming traffic:** Plain HTTP, HTTP/1.1 and HTTP/2 over HTTPS (Spring Boot/Tomcat and ASP.NET Core/Kestrel), and Server-Sent Events (SSE).
- **Outgoing HTTP and DNS:** HTTP/1.1 over plain TCP and HTTP/1.1 or HTTP/2 over HTTPS (JDK `HttpClient`, `HttpsURLConnection`, Netty, and .NET `HttpClient`), plus DNS lookups (including `SRV` lookups such as `mongodb+srv://`).
- **Databases, caches, and queues:** PostgreSQL (plain and TLS), MySQL (plain and TLS), MongoDB (plain, `mongodb+srv://`, and TLS), Redis, and Kafka.
- **Launchers and child processes:** Apps started directly or through `.bat`, `cmd /c`, `mvnw.cmd` / `mvn`, or PowerShell (`pwsh`) scripts are captured cleanly. If your Java or .NET command spawns Node.js, Python, Go (1.27 or later), or `curl.exe` helper processes, Keploy captures their outgoing calls too — helper processes are recorded through Keploy's per-run proxy, the way Keploy 3.13.0 records them.

## Recording needs no certificate

While you record a Java or .NET app (from Keploy 3.13.1), Keploy captures traffic passively inside the app's own process: none of the app's connections are routed through a proxy or redirected, and Keploy adds no certificate to Windows or your JDK and no truststore to `JAVA_TOOL_OPTIONS`. Your clients talk directly to your app with its own certificate, and your app talks directly to its real APIs and databases.

While you replay (`keploy test`), Keploy starts the app, verifies through Windows that the HTTPS connection belongs to the app it launched and trusts its certificate automatically, and answers outgoing calls from the recording. Only the app that Keploy started trusts the replay certificate, and Keploy makes a new one for every run.

Keploy adds nothing to the Windows certificate store or to your JDK, in either step. The certificate you made above is the app's own.

## Live output and clean stop

From Keploy 3.13.0, Keploy launches your application inside its own Windows pseudo console (ConPTY), which requires Windows 10 (version 1809 or later), Windows 11, or Windows Server 2019 or later:

- **Live output with colors.** Your app's logs stream live with line buffering and terminal colors preserved in PowerShell, Command Prompt, and the VS Code terminal.
- **Clean shutdown on Ctrl+C.** Stopping a recording or test run with Ctrl+C (or from VS Code extension 3.5.1 or later) delivers Ctrl+C to the app inside its own pseudo console, so Java, .NET, Node.js, Python, and Go apps run their shutdown hooks cleanly.

## Next steps

- [Local quickstart (Linux, macOS, Windows)](/docs/traffic-replay/quickstart/local/)
- [Installing Keploy on Windows (native, WSL, Docker)](/docs/installation/windows-installation/)
- [Mock your existing test suite on Windows](/docs/universal-mocker/mock-your-tests/#windows)
- [Run the Keploy VS Code extension on Windows](/docs/universal-mocker/vscode/windows/)
- [Keploy CLI commands](/docs/running-keploy/cli-commands/)
- [Where your tests and mocks are stored](/docs/keploy-explained/integration-testing-faq/#where-are-my-tests-and-mocks-stored)
- [Record production traffic with the live recording agents](/docs/traffic-replay/quickstart/kubernetes/)

Exchange rates in both walkthroughs are served by [Exchange Rate API](https://www.exchangerate-api.com) (Rates By Exchange Rate API).
