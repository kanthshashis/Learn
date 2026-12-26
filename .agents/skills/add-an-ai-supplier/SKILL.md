---
name: add-an-ai-supplier
description: Connect another AI model supplier, or change how one is called. Use for any work in server/src/main/java/learn/model.
---

# Add an AI supplier

First check whether you need code at all. A service with an OpenAI-compatible chat interface needs only settings: `llm.provider=compatible` and `compatible.baseUrl`. See `docs/configuration.md`.

For a supplier with its own format:
1. Open its current API reference. Do not work from memory: names of fields and models change.
2. Copy the shape of `GeminiProvider`. Turn a `ChatRequest` into its format, and its answer into plain text.
3. Sort the failures into `BUSY`, `REFUSED` and `UNAVAILABLE`. A blocked or refused answer is `REFUSED`, not empty text.
4. Leave out the model's own notes ("thinking") from the answer.
5. In `Providers`: add the name to `NAMES` and one `case`. Read the key with `needed(...)` from an environment variable.
6. Add a test to `ServerTest` with a stand-in server: address, sign-in header, roles, token limit, refusal.
7. Add it to `SUPPLIERS` in `web/js/features/enterprise.js`, to `test_supplier_settings`, `docs/configuration.md` and `config/learn.properties.example`.
8. Try it once with a real key, outside the tests: Administration, AI models, Send a test. Then try "Review a change" and "Draft this chapter with AI", because these need JSON.
