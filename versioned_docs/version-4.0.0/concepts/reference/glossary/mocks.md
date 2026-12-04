---
id: mocks
title: "What are Mocks in Testing? Mocks vs Stubs vs Fakes"
sidebar_label: Mocks
description: "Learn what mocks are in software testing, how they differ from stubs and fakes, and when to use data mocking for faster, more reliable test suites."
tags:
  - explanation
  - Glossary
keywords:
  - API
---

## What are data mocks?

Data mocks refer to the synthetic data that mimics real-world datasets, which is useful for testing, training machine learning models, and simulating data flows without relying on actual production data. They can also be generated with the help of AI. Data mocks are often used in Software Development to test code that interacts with data, such as APIs and databases. Data mocking can be used to:

- Test code that is not yet connected to a real data source.
- Test code that is expected to handle errors or unexpected data.
- Test code that is expected to work with different types of data.
- Speed up the testing process by avoiding the need to wait for real data to be loaded.

## What are the benefits of data mocking?

- **Increased test coverage**: Data mocks can be used to test code that is not yet connected to a real data source. This can help to increase the test coverage of the code, and it can help to identify bugs that would not be found if the code was only tested with real data.
- **Improved testing speed**: Data mocking can be used to speed up the testing process by avoiding the need to wait for real data to be loaded. This can be especially beneficial for large data sets or for tests that need to be run repeatedly.
- **Enhanced flexibility**: They can be used to test code with different types of data. This can help to ensure that the code is robust and that it can handle unexpected data.
- **Simplified debugging**: Data mocks can be used to simplify debugging by providing a controlled environment for testing. This can help to identify the source of bugs more easily.

## Challenges of using data mocks:

- **Data accuracy**: It is important to ensure that the mock data is accurate and that it represents the real data as closely as possible. This can be challenging, especially for complex data sets.
- **Data consistency**: It is important to ensure that the mock data is consistent. This means that the data should be generated in a way that ensures that it is always the same.
- **Data maintenance**: Mock data can be time-consuming to create and maintain. This is especially true for large data sets or for data that needs to be updated frequently.

## Overcoming the challenges

Keploy can generate dependency mocks in addition to the testcases by recording your application network calls making your testing process not only faster than unit tests but also incredibly efficient.

<video autoPlay loop muted playsInline width="800" height="348" style={{maxWidth:'100%',height:'auto'}} aria-label="Keploy recording API calls and replaying them using generated mocks" poster="https://keploy-devrel.s3.us-west-2.amazonaws.com/docs/webp-s3/gif/record-replay-poster.webp"><source src="/docs/gif/record-replay.mp4" type="video/mp4" /></video>

Since these data mocks are generated based on the real-time capturing of API calls from your application, they will be from real-world scenarios. This can help to ensure that the data mocks are accurate and that it represents the real data as closely as possible. As well as, it makes the data maintenance process easier by providing a same environment for testing. This can help to identify the source of bugs more easily.

## Related Terms

- [Stubs](/docs/concepts/reference/glossary/stubs/) — a simpler stand-in for dependencies, often confused with mocks.
- [Unit Testing](/docs/concepts/reference/glossary/unit-testing/) — mocks isolate the unit under test.
- [Integration Testing](/docs/concepts/reference/glossary/integration-testing/) — mock external systems between components.
- [Browse all testing terms](/docs/concepts/reference/glossary/) — the full Keploy glossary.
- [What is a mock server?](https://keploy.io/blog/community/mock-server) — how a mock server stands in for real APIs during testing.
