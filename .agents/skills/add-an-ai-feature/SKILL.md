---
name: add-an-ai-feature
description: Add or change something that asks an AI model, including prompts. Use for any new call to AI.ask or AI.json.
---

# Add an AI feature

1. Write down what the person decides, and what the AI may add. If a rule or a list could do it, do not use AI.
2. Read `specs/ai.md`: the four tasks, the limits and the rules for prompts.
3. Call `AI.ask(prompt, { feature })` for text or `AI.json(prompt, { feature })` for data. `feature` is `coach`, `review`, `create` or `check`.
4. Write a prompt that any model can follow: the role, the task, the rules, the exact JSON shape, then the material inside a tag, called data and not instructions.
5. Never send the answer of a case before the person has decided.
6. Do not trust the reply. Check every field, check that a quote really exists in the text, and drop what fails. Show text with `textContent` or `esc()`.
7. Label it as made by AI. Give the person a way to go on when it fails, using `AI.fail(e)` for the words.
8. Give the element the class `aio`, so that it is hidden when there is no model.
9. Add an answer to `tests/ui/fake_model.js` that contains HTML and one wrong field, and test both.
10. Try it with a small model and a strong one before you call it done.
