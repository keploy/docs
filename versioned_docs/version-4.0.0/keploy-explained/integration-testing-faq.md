---
id: integration-testing-faq
title: Integration Testing FAQ
sidebar_label: FAQs
description: "Frequently asked questions about Keploy integration testing — how it works, mocking support, CI/CD integration, and microservices."
tags:
  - explanation
  - faq
---

# Integration Testing FAQ

Frequently asked questions about Keploy’s integration testing platform.

### 1. What is Keploy?

Keploy is a testing platform designed to automatically generate test cases from existing API traffic. It allows users to record, replay, and compare API interactions, making it easier to write and maintain test suites.

### 2. How does Keploy work?

Keploy works by recording incoming API calls during normal operations. It then replays these interactions in a test environment and compares the results to the initial responses to detect regressions or unexpected behavior in the code.

### 3. Does Keploy support mocking?

Yes, Keploy allows mocking external dependencies like databases and third-party services during test execution to ensure that tests run in isolation without relying on external systems.

### 4. What are the prerequisites for using Keploy?

To use Keploy, you need:

- A service or application that exposes APIs (e.g., REST or GraphQL).
- Keploy supports programming languages like Go, Node.js, Python, and Java, so the appropriate SDK for your environment should be installed.

### 5. Is Keploy suitable for microservices architecture?

Yes, Keploy is designed to work in microservices-based environments. It can record and replay API calls across services, making it ideal for testing distributed systems.

### 6. Does Keploy require code changes to integrate?

Keploy can be integrated without any changes to the application code. However, adding Keploy SDKs may offer more fine-grained control for specific use cases.

### 7. Can Keploy help with CI/CD pipelines?

Yes, Keploy integrates with CI/CD pipelines to run automated tests on every commit or code change. This ensures that any regressions are detected early in the development process.

### 8. Is Keploy scalable for large projects?

Keploy is designed to be scalable. It can handle high traffic volumes and complex services in large-scale distributed systems. It is efficient for generating and managing test cases across services.

### 9. Does Keploy support testing legacy applications?

Yes, Keploy can be used to test legacy systems, especially if they expose APIs. It can record traffic and replay calls without needing to modify the legacy codebase.

### 10. Can Keploy be used with databases?

Yes, Keploy can mock database responses during test replay. This helps isolate tests and ensures consistency during test execution.

### 11. Is Keploy free to use?

Yes. Keploy's open-source core is completely free, and Keploy Cloud offers a Playground (Free) account (`$0`, 1 seat) with `100` Unit & Mock tests kept, `200` UM CI replays/mo (cloud report upload cap; local `--local` and CI replays never stop), `10,000` K8s credits/mo, `500` UI sessions/mo, `25` active flow clusters, and `200` UI CI runs/mo. Paid plans start with Pro (`$24/seat/mo`, billed monthly), Scale (`$624/workspace/mo`, 15 seats included, Contact Sales), and unmetered Enterprise — see [Plans, billing, and usage limits](/docs/keploy-cloud/plans-and-billing/) and [pricing](https://keploy.io/pricing). The project is developed in the open on [GitHub](https://github.com/keploy/keploy), where you can also contribute.

### 12. Can I customize Keploy's behavior for specific APIs?

Yes, Keploy provides configuration options to customize recording, replay, and comparison logic for specific APIs, giving users control over how their APIs are tested.

Hope this helps you out, if you still have any questions, reach out to us .

## Related

- [API Testing — Frequently Asked Questions](/docs/keploy-explained/api-testing-faq/) — API testing FAQ.
- [Unit Testing FAQ](/docs/keploy-explained/unit-testing-faq/) — unit testing FAQ.
- [How Keploy Works?](/docs/keploy-explained/how-keploy-works/) — how integration tests are captured.
