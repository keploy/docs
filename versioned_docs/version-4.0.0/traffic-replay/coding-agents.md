---
id: coding-agents
title: Use with coding agents
description: Let Claude Code, Cursor, Codex or another coding agent connect a cluster, triage a failed pull request, accept intended changes and review Keploy branches.
keywords:
  - claude code
  - cursor
  - codex
  - ai agent
---

Every Keploy command an agent needs prints a **NEXT** block: what happened, and the exact command to run next. The `keploy k8s`, `status`, `triage`, `accept` and `review` commands also answer in JSON with `--json`. A coding agent can therefore run the whole loop from a single instruction. It asks you only the questions it can't answer from the code: whether a changed response is intended.

<AgentPrompt>

I want you, my coding agent, set up to run Keploy for me: connect a cluster, fix a failed pull request and review Keploy branches. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: run `keploy --version`, and tell me which coding agents you find on this machine (Claude Code, Cursor, Codex, Antigravity or GitHub Copilot). If the Keploy CLI is missing, install it as the Kubernetes quickstart shows (https://keploy.io/docs/traffic-replay/quickstart/kubernetes.md) and tell me what you installed. There's nothing else to install for you: every `keploy k8s` and `keploy cloud` command prints a NEXT block.
2. Sign me in as that quickstart shows: give me the page and the code, and wait while I approve.
3. Ask me only what you can't find out yourself, and explain each choice in one line: whether to add the optional CI skill (`keploy skill install ci`, which teaches you `keploy ci setup` and `keploy ci doctor`), for which agents (add `--agent github-copilot` for Copilot, which isn't detected), and whether to install it into this repository (`--project`) or my home directory.
4. If I want it, run `keploy skill install ci` with my choices and show me the output.
5. From now on, follow the NEXT block each Keploy command prints, and add `--json` to the `keploy k8s`, `status`, `triage`, `accept` and `review` commands when you need to read their output.
6. Check it worked: `keploy --version` prints a version, sign-in succeeded, and the CI skill (if I chose it) installed for the agents I picked.
7. Tell me what you did and what changed, then offer the next step, using the page's prompts: set Keploy up on a cluster with `keploy k8s setup`, sort out a failed Keploy check on my pull request, or review the Keploy branches waiting on me.

Stop and ask me before you accept a change, approve a branch, push or commit. Never edit a recorded test or mock to make a pull request pass. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## Set up your agent

There's nothing to install for the agent. Every `keploy k8s` and `keploy cloud` command prints a **NEXT** block, and the agent follows it. Install the Keploy CLI, sign in, and give your agent one of the prompts below.

**Optional: the CI skill.** It teaches the agent to set up and check the CI step with `keploy ci setup` and `keploy ci doctor`:

```bash
keploy skill install ci
```

It installs for the agents Keploy detects on your machine: Claude Code, Cursor, Codex and Antigravity. GitHub Copilot isn't detected, so name it with `--agent github-copilot`. `--project` installs into the current repository instead of your home directory.

## Prompts that work

| You want to                | Tell your agent                                            |
| -------------------------- | ---------------------------------------------------------- |
| Set Keploy up on a cluster | _"Install Keploy and run `keploy k8s setup`."_             |
| Fix a failed pull request  | _"The Keploy check failed on my PR. Can you sort it out?"_ |
| Review a branch            | _"Review the Keploy branches waiting on me."_              |

## What the agent does with a failed pull request

1. Runs `keploy cloud status` to find the pull request's run and branch.
2. Runs `keploy cloud triage`. It reads each failure group's question, compares the failing responses with your diff, and asks you which changes are intended.
3. For a regression, it fixes the code and pushes.
4. For an intended change, it records your answer and runs `keploy cloud accept --reviewer <someone>`, which deletes the outdated tests and requests that person's review.
5. If you change your mind, it runs `keploy cloud restore-test`.

A reviewer's agent runs `keploy cloud review list`, then `review diff`, explains the diff, and approves only when the reviewer says so.

:::caution Don't let an agent edit tests
If an agent proposes editing a recorded test or mock to make a pull request pass, stop it. Accepting a change means deleting the outdated test through review, and the next recording captures the new behaviour. Editing by hand is possible but not recommended: see [Accepting never edits a test](/traffic-replay/review-test-changes/#accepting-never-edits-a-test).
:::

## Related

- [Drive transforms and virtual services with coding agents](../transforms/coding-agents.md) (local `keploy test` and standalone virtual services)
- [Review test changes](/traffic-replay/review-test-changes/), the same flow by hand
- [`keploy cloud` reference](/traffic-replay/cli-keploy-cloud/)
