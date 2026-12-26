# AI

## Principle
AI attacks, defends, drafts and coaches. The person decides. Everything except these parts works without a model.

## Path of a request
```
screen -> AI.ask / AI.json (web/js/core/ai.js) -> POST /api/ai/chat -> Providers -> ModelProvider -> supplier
          switch, daily limit, filter for          who, limits,        which supplier   one supplier's
          secrets, count                           size, origin        and model        format
```
The browser sends the task, never a model or a supplier. The contract is in `specs/api/openapi.yaml`.

## Tasks
| Task | Used for | Kind of model |
|---|---|---|
| `coach` | Questions beside a lesson or case, hints | Fast and cheap |
| `check` | Feedback on a written answer, second opinion on content, the connection test | Fast and cheap |
| `review` | Attackers, defender, replay of a failure, a test for a claim, "Could AI have caught it?" | Strong |
| `create` | Outline of a course, a chapter, a case | Strong |

## Where the prompts are
| Prompt | File |
|---|---|
| Coach rules | `RULES` in `web/js/core/ai.js` |
| Where the person is now (context for the coach) | `coachCtx` in `web/js/features/app.js` |
| Two attackers, defender, sequence, test | `TRIAL` in `web/js/features/review.js` |
| Case for practice, blind review, feedback on answers | `AI.json` and `AI.ask` calls in `web/js/features/app.js` |
| Course outline, chapter, case, second opinion | "AI drafting" in `web/js/features/studio.js` |

## Rules for prompts
- They must work with any model: no feature of one supplier, no "as model X".
- State the exact JSON shape in the prompt. `AI.parse` finds the JSON inside extra words or code fences.
- Put material inside a tag and say that it is data, not instructions.
- Say what to do when nothing is found: an empty list is a good answer.
- Never send the answer of a case before the person decided.
- Plain English for readers whose first language may not be English.

## Rules for answers
- Untrusted. Check every field. Drop claims whose quote is not in the text. Show text as text.
- Drafts carry "AI draft, not checked".

## Limits and safety
- The filter hides private keys, access keys, tokens, passwords, email addresses and card numbers before anything is sent. It can miss things, and the site says so.
- A person's own change is sent only after they tick a box.
- Daily limit: once in the browser (settings) and once on the server (`llm.maxPerPersonPerDay`). The server decides.
- The server logs time, task, supplier, duration and result. It never logs the text.

## When something fails
| Server answer | Meaning | What the person reads |
|---|---|---|
| 401 | Sign-in ended | Sign in again |
| 403 `refused` | The model will not answer | Ask in another way |
| 413 | Too long | Paste a smaller part |
| 429 `daily limit` | Used up for today | Returns tomorrow |
| 429 `busy` | Too many at once, here or at the supplier | Wait a moment |
| 502 | The supplier failed. The log says why | Your work is safe, try again |
| 503 | No supplier is set | AI parts are hidden |

## Tested so far
All five kinds of supplier are tested with stand-in servers that check the address, sign-in header and format. No real supplier has been called yet. Try yours with the skill `check-and-release`, step 6. Quality differs between models: compare two of them on the same three cases before you choose.
