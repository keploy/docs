---
id: index
title: Coverage report from keploy test
sidebar_label: Coverage report from keploy test
description: "Measure how much of your code the Keploy tests cover: set up your language, run keploy test, read the coverage report it writes, then follow your language's page to merge that coverage with your unit tests' coverage. Java configures dynamic deduplication instead."
tags:
  - coverage
keywords:
  - coverage
  - unit tests
  - code coverage
  - Golang
  - Go Test
  - java
  - jacoco
  - node
  - npm
  - nyc
  - python
  - coveragepy
---

Run `keploy test` and Keploy writes a coverage report next to the test results. Each language needs one thing in place first, or the report has nothing to count: a `go build -cover` build for Go, the JaCoCo agent for Java, `nyc` for JavaScript, and `coverage` (coverage.py) for Python. [Test coverage](../../quickstart/code-coverage.md) lists what to install for each language.

To merge the coverage of your Keploy tests with your own unit tests' coverage, follow the page for your language: [Go](go.md), [JavaScript](javascript.md) or [Python](python.md).

The [Java](java.md) page is a different job. It configures the Keploy Java agent for dynamic deduplication (Enterprise) with in-process JaCoCo coverage, and it does not merge unit-test coverage.

To get the report, run your tests with the application command:

```bash
keploy test -c "your_application_command"
```

After successful execution of this command, A coverage report would be generated inside the test-run folder of keploy/reports.

```sh
keploy
├── reports
│   └── test-run-0
│       ├── coverage.yaml
│       └── test-set-0-report.yaml
└── test-set-0
    ├── mocks.yaml
    └── tests
        ├── test-1.yaml
        └── test-2.yaml
```
