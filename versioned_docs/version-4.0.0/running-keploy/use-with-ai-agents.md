---
id: use-with-ai-agents
title: Use Keploy with AI coding agents
sidebar_label: Connect your agent
pagination_label: Connect your coding agent
description: "Connect Keploy to Claude Code, Cursor, Codex, Windsurf, Antigravity or GitHub Copilot: install Keploy's MCP server and skills, sign in without a browser, and read the NEXT block Keploy prints for agents."
tags:
  - ai agents
  - mcp
  - installation
keywords:
  - keploy mcp
  - claude code
  - cursor
  - codex
  - github copilot
  - ai coding agent
  - mcp-install
  - agent skills
---

Keploy works from AI coding agents as well as from your terminal. The CLI can install Keploy's MCP server and skills into your agent, sign in without blocking the agent's shell, and end every run with a block of next steps the agent can follow.

Install the CLI first: see [Install the CLI](/docs/server/install/).

This page covers connecting an agent to Keploy. For what the agent then does in each product, see [Universal Mocker with a coding agent](/docs/universal-mocker/guides/coding-agents/), [Traffic Replay with coding agents](/docs/traffic-replay/coding-agents/) and the [UI Testing agent quickstart](/docs/ui-capture/quickstart-agent/).

## Connect your agent

Pick the option that fits how you use your agent.

| You want your agent to                                                     | Run                                   |
| -------------------------------------------------------------------------- | ------------------------------------- |
| Follow Keploy's own steps for recording, mocking and replay (agent skills) | `keploy skill install`                |
| Call the API Testing or UI Testing tools over MCP                          | `keploy mcp-install --editor <agent>` |

`<agent>` is one of `claude-code`, `cursor`, `windsurf`, `claude-desktop`, `codex`, `antigravity` or `github-copilot`.

### Agent skills

```bash
keploy skill install
```

Skills teach your agent Keploy's workflow (record, replay, mock your tests, wire CI). Run it once after you install Keploy, and again after you add a new agent. Useful flags:

- `--agent claude-code,cursor`: only these agents.
- `--project`: install into the current repository instead of your home folder.
- `--dry-run`: list the files it would write, and write nothing.

See [`keploy skill`](/docs/running-keploy/cli-commands/#skill) for every option.

### MCP server

Recording, mocking and replay don't need MCP: the skills above cover them. Add the MCP server only when you want your agent to call the API Testing or UI Testing tools.

```bash
keploy mcp-install --editor claude-code
```

This creates a personal access token for MCP and writes it into the agent's config. Useful flags:

- `--all`: install into every MCP-aware agent found on this machine. GitHub Copilot has no config file to detect, so pass `--editor github-copilot` for it.
- `--scope project`: install for the current repository only (Claude Code, Cursor and Codex). For Cursor and Codex this writes the token into a file inside your repository, so keep that file out of git.
- `--rotate`: create a new token and revoke the old one. Every agent you connected earlier then needs `mcp-install` again.

## Sign in from an agent

An agent's shell usually shows output only after a command exits, so `keploy login` (which waits for you to approve in a browser) would block it. Split the sign-in in two:

```bash
keploy login --no-wait   # prints a link and a code, then exits
keploy login --finish    # run after you approve; waits up to 70 seconds
```

The link is `https://app.keploy.io/activate`. Approve the code only if you started this sign-in yourself; it expires after 15 minutes. Add `--json` to either command to get a single JSON object back.

In CI, set `KEPLOY_API_KEY` instead, and Keploy never opens a browser.

## Let the agent follow the NEXT block

Commands such as `keploy record`, `keploy test` and `keploy status` end with a `KEPLOY NEXT` block: where your tests stand, what to ask you, and the next command to run. For example, after a green run:

```output
=== KEPLOY NEXT ===
phase:    verified_green
summary:  All 3 test(s) passed across 1 test-set(s). Suite is green and dependency-free.
ask:      Want me to (a) cover another resource, (b) wire CI so this runs on every PR, or (c) stop here?
```

Run `keploy status` at any time to print it again, or `keploy status --json` to get it as JSON.

## Kubernetes

To connect a cluster from an agent, ask it to run:

```bash
keploy k8s setup
```

It sets up Keploy on the cluster and records a service. See the [Traffic Replay quickstart](/docs/traffic-replay/quickstart/kubernetes/) for what it needs.

## Related

- [Quickstart](/docs/server/install/): record and replay your first app.
- [Mock your tests with coding agents](/docs/universal-mocker/guides/coding-agents/): the Universal Mocker workflow from an agent.
- [CLI commands](/docs/running-keploy/cli-commands/): every command and flag.
