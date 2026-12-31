---
id: continuous-integration
title: "What is Continuous Integration (CI)?"
sidebar_label: Continuous Integration
description: "Continuous integration is the practice of merging small code changes into a shared branch often, with every change built and tested automatically."
tags:
  - explanation
  - Glossary
keywords:
  - continuous integration
  - what is continuous integration
  - keploy
head:
  - tag: link
    attrs:
      rel: canonical
      href: https://keploy.io/blog/community/continuous-integration
---

Continuous integration (CI) is a development practice where developers merge small code changes into a shared branch several times a day. Each merge triggers an automated build and test run, so broken code gets caught early instead of piling up until release.

A CI service such as GitHub Actions, GitLab CI or Jenkins runs these checks on every pull request and reports a pass or fail status before the code is merged.

Keploy fits into this step by recording real API traffic and replaying it as tests in your CI pipeline, with dependencies mocked from the same recordings. See [Run on every pull request](/docs/traffic-replay/run-in-ci/) for setup.

For a full guide, see [continuous integration](https://keploy.io/blog/community/continuous-integration).
