---
name: debate-a-decision
description: Let several roles argue about a product, design or technical decision and settle it. Use when a choice is expensive to change or people disagree.
---

# Debate a decision

1. Check `specs/decisions.md`. If it is settled there, you need a new fact to reopen it.
2. Write a short brief: the question, the facts, what is settled, what a good answer must do. Do not write your own favourite.
3. Choose three to five roles from `.agents/roles` that will disagree. Always include `skeptical-developer`.
4. **Round 1.** Each role answers alone, without seeing the others.
5. **Check the facts.** Test every claim that the answers depend on: read the code, run it, open the source. Mark each as verified or not verified.
6. **Round 2.** Each role reads all answers and the facts. For each other answer: its most damaging failure as a sequence of events, rated fatal, serious or tolerable. Then what it now concedes.
7. **Settle.** One answer, the reason, what was rejected and why, and the cheapest test that would prove it wrong.
8. Add it to `specs/decisions.md`. Do not average the answers, and do not count votes.

If your tool can't start several agents, play the roles one after another and write each answer down before you start the next.

The longer method is in `.agents/skills/adversarial-review`. To question a person about their own plan, use `.agents/skills/grilling`.
