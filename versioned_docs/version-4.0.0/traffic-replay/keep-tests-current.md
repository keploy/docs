---
id: keep-tests-current
title: Keep tests current
description: "How a Keploy test suite stays in step with your service: outdated tests leave through reviewed deletions, new behaviour arrives through recordings, and branches stay up to date with main."
keywords:
  - restore test
  - keploy branch rebase
  - outdated tests
  - test maintenance
interface_switch: true
---

A recorded suite drifts as your service changes. Keploy keeps it current without anyone editing tests by hand:

- **Outdated tests leave through review.** A pull request that changes behaviour on purpose deletes the tests that recorded the old behaviour, on its Keploy branch (see [Review test changes](/traffic-replay/review-test-changes/)). When the pull request merges, the deletions merge into main.
- **New behaviour arrives through recordings.** After the change ships, record again, and the new behaviour becomes fresh tests (see [Record traffic](/traffic-replay/record-traffic/)).
- **Tests Keploy can't replay are left out.** Auto-replay marks a test it can't replay as **Unreplayable** and leaves it out of pull-request runs (see [Unreplayable tests](/traffic-replay/auto-replay/unreplayable-tests/)).

<AgentPrompt divider="Or do it manually">

I want to keep my app's Keploy tests current on a pull request's Keploy branch: restore tests it shouldn't delete, bring it up to date with main, or merge it by hand. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: run `keploy --version`, and if the Keploy CLI is missing, install it as the Kubernetes quickstart shows (https://keploy.io/docs/traffic-replay/quickstart/kubernetes.md) and tell me what you installed. Ask me for the app (APP, written as `namespace.deployment`) if I haven't said, then run `keploy cloud review list --app APP` to find the branch's name or ID (BRANCH) and tell me its state.
2. Ask me only what you can't find out yourself, and explain each choice in one line: restore (the branch deletes a test that should stay), rebase (main's tests changed since the branch was created), or merge by hand (my CI has no push-to-main run).
3. To restore, run `keploy cloud restore-test --app APP --branch BRANCH` without `--test` to list what the branch deletes, and ask me which to bring back. Then run it with `--test TEST_SET/TEST` for each one and `-m "REASON"`, and tell me the branch now asks for review again.
4. To rebase, run `keploy cloud branch-rebase --app APP --branch BRANCH`. If it lists conflicts, show me each one and ask whether to keep the branch's version or take main's, then run it again with a `--resolve` for each, such as `--resolve test_case:ID=branch` or `--resolve mock:ID=main`.
5. To merge by hand, run `keploy cloud branch-merge --app APP --branch BRANCH`. It checks that the pull request merged and needs the branch's approval: never add `--force` or `--bypass-review` unless I say so.
6. Check it worked: the restore or rebase finishes with no conflicts left, `keploy cloud review list --app APP` shows the branch's new state, and the next `keploy cloud replay` no longer fails because the branch is behind main.
7. Tell me what you did and what changed, then offer the next step: re-run the pull request's check, or record the new behaviour after the release (https://keploy.io/docs/traffic-replay/record-traffic.md).

Stop and ask me before you restore a test, resolve a conflict or merge a branch. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## Restore a deleted test

If a branch deleted a test that should have stayed, bring it back as a new commit:

```bash
keploy cloud restore-test --app shop.orders --branch feat/greet \
  --test test-set-0/get-items-by-id-2 -m "The 404 wording change was reverted"
```

- `--test` takes `<test set>/<test>`, or a deleted Test set's name. Repeat it to restore several.
- Without `--test`, the output lists everything the branch deletes, so you can pick.
- The restore is a new commit, so an earlier approval no longer covers the branch's head, and the branch asks for review again.

Restoring brings back the version main had when the branch started. Merging the branch then leaves main's copy of that test as it is.

## Bring a branch up to date with main

If main's tests changed after the pull request's branch was created, for example because another pull request merged, rebase the branch:

<CLI>

```bash
keploy cloud branch-rebase --app shop.orders --branch feat/greet
```

If the same test or mock changed on both sides, the rebase stops and lists the conflicts. Settle each one by keeping the branch's version or taking main's:

```bash
keploy cloud branch-rebase --app shop.orders --branch feat/greet \
  --resolve test_case:tc-9=branch --resolve mock:m-3=main
```

</CLI>

<Console>

Open the branch and click **Rebase on main**. If the same test or mock changed on both sides, the conflicts check offers **Resolve**, which opens the changes. For each conflict, pick **Use branch's version**, **Keep main's version** or **Revert to original**.

</Console>

By default, `keploy cloud replay` exits non-zero when the branch is behind main; pass `--allow-stale-branch` to only report it.

## Merge by hand

Branches normally merge when their pull request does: the next CI run on main merges them. To merge one yourself, for example when your CI has no push-to-main run, use the CLI or the Console.

<CLI>

```bash
keploy cloud branch-merge --app shop.orders --branch feat/greet
```

It checks that the pull request has merged first (`--force` skips that check) and needs the branch's approval. Org admins can merge without one using `--bypass-review`.

</CLI>

<Console>

Open the branch and click **Merge now** (**Merge branch to main** when the branch has no pull request). It needs the branch's approval; an org admin who can't approve it can tick **Merge without the required approval**, then click **Merge to main, bypassing review**.

</Console>

## Find a branch

```bash
keploy cloud review list --app shop.orders
```

This lists the branches waiting on your review and your own branches under review, with each one's name and ID. Every branch command accepts either.
