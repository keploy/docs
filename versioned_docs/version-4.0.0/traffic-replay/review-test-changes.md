---
id: review-test-changes
title: Review test changes
pagination_label: Review test changes
description: "What to do when Keploy fails a pull request: triage the failures, fix regressions, accept intended changes on the pull request's Keploy branch, and get them approved."
keywords:
  - keploy cloud triage
  - keploy cloud accept
  - keploy review
  - pull request
  - regression
interface_switch: true
---

When `keploy cloud replay` fails a pull request, every failing test is one of two things:

- **A regression:** the change broke behaviour that should have stayed the same. Fix the code.
- **An intended change:** the response is supposed to differ now, for example a new field or a renamed status. The recorded test is outdated. Delete it on the pull request's Keploy branch and have a reviewer approve that.

The pull request's author sorts the failures. A reviewer approves the deletions. Both can do it from the CLI, from the Console, or through a coding agent.

<AgentPrompt divider="Or do it manually">

I want to sort out the Keploy failures on my pull request: fix the regressions, and get the intended changes accepted and reviewed. Do it for me, step by step. Read the Keploy page in the REFERENCE line at the end first, and follow it.

1. Check my setup before you change anything: run `keploy --version`, and install the Keploy CLI if it's missing, with the install script (`https://keploy.io/install.sh`) that https://keploy.io/docs/traffic-replay/run-in-ci.md shows. Then run `keploy cloud status` from the pull request's checkout (or add `--pr PR_NUMBER --repo OWNER/REPO`), and tell me the newest CI run, its Keploy branch, the review state and the next command. If nothing failed, say so and stop.
2. Run `keploy cloud triage --run RUN_ID --app APP` (or `--pr PR_NUMBER` to find the run), and read each failure group's question and the failed tests it downloads to `.keploy-triage/`.
3. For each group, compare the failing responses with my diff and give me your read in one line: `regression` (my change broke it), `intended` (the new behaviour is what I meant) or `not-code` (not caused by the code, such as an environment issue). Ask me to confirm each verdict: this is my decision.
4. Record each verdict with `keploy cloud triage --run RUN_ID --group GROUP_ID --verdict VERDICT`.
5. For a regression, propose the fix and make it once I agree. For `not-code`, tell me what to fix before the job is re-run.
6. For intended changes, explain that accepting deletes the outdated tests on the pull request's Keploy branch, ask me who should review, then run `keploy cloud accept --run RUN_ID --app APP --reviewer REVIEWER` (without `--reviewer`, it lists who may review).
7. Push, or re-run the CI job, once I agree.
8. Check it worked: `keploy cloud status` shows the review requested or approved, and the CI step passes once the branch is approved. If the reviewer asks for changes, show me their message, and once I've answered, run `keploy cloud review request --app APP --branch BRANCH --reviewer REVIEWER -m "MESSAGE"`.
9. If I'm the reviewer instead, run `keploy cloud review list` and `keploy cloud review diff --app APP --branch BRANCH`, explain what the branch deletes or restores, and run `keploy cloud review approve --app APP --branch BRANCH --head HEAD_SEQ` only when I say so.
10. Tell me what you did and what changed, then offer the next step: restore a test the branch shouldn't delete (https://keploy.io/docs/traffic-replay/keep-tests-current.md).

Stop and ask me before you record a verdict, accept changes, approve a branch, commit or push. Never edit a recorded test or mock to make the check pass. When sign-in needs me, give me the link or command and wait: never type my password or a one-time code.

</AgentPrompt>

## For the author

<Steps>

### See where the pull request stands

```bash
keploy cloud status
```

Run it from the pull request's checkout. It finds the pull request from your git branch (or pass `--pr 412 --repo acme/shop`) and shows the newest CI run, the Keploy branch, the review state and the next command to run.

### Triage the failed run

```bash
keploy cloud triage --run RUN_ID --app shop.orders
```

Replace `RUN_ID` with the run's ID.

The run ID is in the CI job's output and summary; `--pr 412` finds the run by pull request instead. Triage downloads the failed tests with their mocks into `.keploy-triage/<run>/`. It groups the tests that fail the same way, for example every test whose response lost the same field, and gives each group an ID and a question about what changed.

### Answer each group

```bash
keploy cloud triage --run RUN_ID --group GROUP_ID --verdict intended
keploy cloud triage --run RUN_ID --group OTHER_GROUP_ID --verdict regression
```

Replace `RUN_ID` with the run's ID, `GROUP_ID` with a group ID that triage printed and `OTHER_GROUP_ID` with another group ID that triage printed.

| Verdict      | Means                                                                  | What to do                                                                                                                      |
| ------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `regression` | The change broke this                                                  | Fix the code and push. The next run replays again.                                                                              |
| `intended`   | The new behaviour is correct                                           | It's accepted in the next step                                                                                                  |
| `not-code`   | The failure isn't caused by the code, for example an environment issue | Nothing is deleted, and the test stays in the suite. The check stays red until the cause is fixed: fix it, then re-run the job. |

### Accept the intended changes

```bash
keploy cloud accept --run RUN_ID --app shop.orders --reviewer asha@acme.io
```

`accept` deletes the tests you marked `intended` on the pull request's Keploy branch and asks the reviewer to review. Without `--reviewer`, it lists who may review.

### Wait for the review

Push, or re-run the CI job. With the outdated tests gone, the tests pass on the branch, and the CI step waits for the approval and then passes. If the reviewer asks for changes, `keploy cloud status` shows their message. Answer it, then ask again:

```bash
keploy cloud review request --app shop.orders --branch BRANCH --reviewer asha@acme.io -m "Kept the deletions: the greeting change is intended"
```

Replace `BRANCH` with the Keploy branch's name.

</Steps>

### Accepting never edits a test

`keploy cloud accept` doesn't rewrite a recorded test to make it pass. It deletes the outdated test, a reviewer approves the deletion, and the next recording, after the pull request merges, captures the new behaviour.

Editing a recorded test by hand is possible, but we don't recommend it: an edited test records something your service never did, while a fresh recording is real traffic. Delete the outdated test and record again instead. Deleted a test by mistake? [Restore it](/traffic-replay/keep-tests-current/#restore-a-deleted-test).

## For the reviewer

<CLI>

```bash
keploy cloud review list                                        # branches waiting on you
keploy cloud review diff --app shop.orders --branch BRANCH    # what the branch changes
keploy cloud review approve --app shop.orders --branch BRANCH --head HEAD_SEQ
```

Replace `BRANCH` with the Keploy branch's name and `HEAD_SEQ` with the head commit number that `review diff` printed.

- `review diff` writes the branch's changes against main to `.keploy-review/BRANCH/` and prints the branch's head commit, so you or your coding agent can read exactly what the branch deletes or restores.
- `review approve --head HEAD_SEQ` approves the head you actually saw. `HEAD_SEQ` is the number of the branch's newest commit, which `review diff` prints. If the author adds a commit after that, your approval doesn't carry over, and the branch asks for review again.
- To push back instead, run `keploy cloud review request-changes --app shop.orders --branch BRANCH -m "Restore the 404 test; that wording must not change"`.

</CLI>

<Console>

**Branch reviews** lists, under **To review**, the branches waiting on you, each with its pull request, its developer and where your review stands. **Branches** lists every Keploy branch of the app.

Open a branch to review it:

- **Conversation** shows its commits and review requests, what it's waiting on (a reviewer, a rebase onto main, uncommitted changes), the pull request it belongs to, and the reviewers.
- **View changes**, at the top, shows what the branch changes against main. **Commits** lists its commits, each with how many tests it changes.
- **Approve** approves the branch's current head. A reviewer can also request changes or leave a comment, and an author can re-request review or **Rebase on main**.

Normally you don't merge from this page: the branch merges into main's tests when its pull request merges and your pipeline's Keploy step runs on main. The panel on the right, **How merging works here**, says the same. The page's merge action is for when CI won't do it.

</Console>

<BranchStatesDiagram />

A branch moves through these states: **open**, **review requested**, then **approved** or **changes requested**, and finally **merged** or **closed**. Keploy creates it the first time a pull request's run fails, and finds it again on later runs by repository and pull-request number.

An author can't approve their own branch or be named as its reviewer; only an org admin may approve their own, and that's recorded as a self-approval. An org admin can also merge without an approval (`keploy cloud branch-merge --bypass-review`), which is recorded on the branch's timeline and the pending reviewers are told.

## When the pull request merges

Nothing else to do. The CI run on the push to main merges the pull request's Keploy branch into main's tests (see [Run on every pull request](/traffic-replay/run-in-ci/#what-the-step-does)), and the next recording captures the new behaviour.
