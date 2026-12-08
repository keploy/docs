---
id: index
title: Test coverage
sidebar_label: Test coverage
description: "Measure how much of your code the Keploy tests cover: run keploy test, read the coverage report it writes, then follow your language's page to merge that coverage with your unit tests' coverage."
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

Run your Keploy tests and Keploy writes a coverage report next to the test results. Nothing needs installing for that. To merge the coverage of your Keploy tests with your own unit tests' coverage, follow the page for your language: [Go](go.md), [Java](java.md), [JavaScript](javascript.md) or [Python](python.md).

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
