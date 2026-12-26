---
name: check-and-release
description: Check the whole product and release a version. Use before a merge to main, a demo or a deployment.
---

# Check and release

1. `mvn -f server package`
2. `node tools/build-catalog.mjs --check`, `python tools/sync-agents.py --check` and `npx prettier@3.10.2 --check web tools tests`
3. `pytest tests/ui`
4. Search for leaks: `git diff main --stat`, then look for keys, real names, customer names and internal addresses.
5. Ask the `reviewer` role to read the change.
6. Start the real server with a real model. As Content author, draft a case with AI. As Administrator, approve it. As Learner, decide it and ask the coach.
7. Do the same without a model: everything except AI must work.
8. Raise the version in `server/pom.xml`. Tag it: `git tag v0.2.0`.
9. Deploy with `docs/deployment.md`. Then open `/api/health` and `/api/ai/health`.
10. Know how to go back: keep the last image or jar. There is no database yet, so going back is only a restart.
