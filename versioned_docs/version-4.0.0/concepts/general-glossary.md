---
id: general-glossary
title: General Glossary for Users
sidebar_label: Glossary
description: Plain-language definitions of software testing terms — unit, integration, end-to-end, regression, mocks, and stubs — for developers new to Keploy.
tags:
  - explanation
  - reference
keywords:
  - API
---

### 1. **API data mocking**

API mocking is a simulation of real APIs and is performed when the production API is not ready. You may come across a
situation where you cannot send an API request to the server because it is not prepared. In such cases, you can mock a
chunk of data from the response and eventually, when you make requests the mocked data will be returned.

### 2. **Idempotency**

An API is idempotent when the outcome of a successful request remains unchanged on making the same request frequently.

### 3. **Noisy field**

Noisy field refers to the random data whose value changes each time you make a request.

For example, a Timestamp is one such property that returns the time when the request is made. Its value is not fed
manually but is automatically recorded therefore, at every call it differs.

### 4. **Interoperability**

Interoperability refers to the situation when the behavior of the data is in its original (native) format when
transferred from one platform to other. It reduces the dependency of files by replacing them with optimized code giving
the same result.

### 5. **Deduplication Algorithm**

Deduplication is a data compression technique wherein redundant copies of the same data are identified and eliminated.
This process involves hash functions or similarity analysis to compare data chunks, enabling the storage system to store
only one instance of each unique data segment, thereby optimizing storage efficiency and reducing redundancy.

## Testing term guides

Longer guides to common software testing terms:

- [Acceptance testing](reference/glossary/acceptance-testing.md)
- [Agile testing](reference/glossary/agile-testing.md)
- [AI test completion](reference/glossary/ai-test-completion.md)
- [Behaviour-driven development (BDD)](reference/glossary/behaviour-driven-development.md)
- [Beta testing](reference/glossary/beta-testing.md)
- [Black box testing](reference/glossary/black-box-testing.md)
- [Code coverage](reference/glossary/code-coverage.md)
- [Component testing](reference/glossary/component-testing.md)
- [Continuous integration](reference/glossary/continuous-integration.md)
- [Cucumber testing](reference/glossary/cucumber-testing.md)
- [Data driven testing](reference/glossary/data-driven-testing.md)
- [Defect management](reference/glossary/defect-management.md)
- [End-to-end testing](reference/glossary/end-to-end-testing.md)
- [Error guessing](reference/glossary/error-guessing.md)
- [Functional testing](reference/glossary/functional-testing.md)
- [Grey box testing](reference/glossary/grey-box-testing.md)
- [gRPC](reference/glossary/grpc.md)
- [Idempotency](reference/glossary/idempotency.md)
- [Integration testing](reference/glossary/integration-testing.md)
- [JUnit](reference/glossary/junit.md)
- [Load testing](reference/glossary/load-testing.md)
- [Manual testing](reference/glossary/manual-testing.md)
- [Microservice testing](reference/glossary/microservice-testing.md)
- [Mocks](reference/glossary/mocks.md)
- [Negative testing](reference/glossary/negative-testing.md)
- [Observability testing](reference/glossary/observability-testing.md)
- [Performance testing](reference/glossary/performance-testing.md)
- [QA automation](reference/glossary/qa-automation.md)
- [Regression testing](reference/glossary/regression-testing.md)
- [Reliability testing](reference/glossary/reliability-testing.md)
- [Software testing life cycle (STLC)](reference/glossary/software-testing-life-cycle.md)
- [Stubs](reference/glossary/stubs.md)
- [Test data generation](reference/glossary/test-data-generation.md)
- [Test-driven development (TDD)](reference/glossary/test-driven-development.md)
- [Unit test automation](reference/glossary/unit-test-automation.md)
- [Unit testing](reference/glossary/unit-testing.md)
- [Visual regression testing](reference/glossary/visual-regression-testing.md)
- [White box testing](reference/glossary/white-box-testing.md)
