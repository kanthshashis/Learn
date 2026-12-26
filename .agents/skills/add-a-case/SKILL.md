---
name: add-a-case
description: Write or change a decision case, where a person approves or blocks a small change. Use for cases in the starter pack and for drafts for the studio.
---

# Write a case

A case takes five minutes: some facts, a change of at most 20 lines, four options, one best answer.

1. Start from something that really happens. Remove names, customers and internal addresses.
2. Put every fact that decides the answer into `ctx`. A careful reader must be able to reach the answer without guessing.
3. Write four options that each start with `Approve` or `Block`. At least one of each. Every wrong option is a mistake that an experienced person could make.
4. Make the options about the same length. Vary the position of the best answer. About one case in three should be safe to approve.
5. `why` explains the chain of events and also why the most tempting wrong answer is wrong.
6. `fix` is a better version, or empty when the change is fine.
7. `rule` is one sentence that a team could put in its review guide.
8. Try to break your own answer: which single unknown fact would change it? Add that fact to `ctx`.
9. Where to put it: the `cases` list of its course file, at the end, then run `node tools/build-catalog.mjs`.
