# Learn: guide for AI coding tools and new developers

Learn is an internal learning platform for organisations. People decide on realistic cases before they see an answer, study short courses, and use the skill in their own work. It is for experienced professionals, so it must look and read like a serious tool. It works with any AI model and also without one.

This file is the single source of instructions for every AI tool. Tool-specific files only point here.

## Read first
1. `specs/product.md`: what it is for, and what it must never become
2. `specs/decisions.md`: what is settled and why. Do not reopen a decision without new facts
3. `docs/architecture.md`: how the parts fit together
4. `specs/backlog.md`: what comes next

## Map
| Folder | Content |
|---|---|
| `web/` | The site. Plain HTML, CSS and JavaScript. No framework, no build step |
| `web/js/core/` | `store.js` (all data goes through `DB`), `ai.js` (all AI goes through `AI`) |
| `web/js/features/` | Screens: `app.js`, `review.js`, `desk.js`, `studio.js`, `enterprise.js` |
| `web/js/ui/` | Shared drawing helpers |
| `web/js/scene/`, `web/vendor/` | The 3D desk and three.js. Rules in `specs/design.md` |
| `web/content/` | The software engineering starter pack |
| `server/` | Java 21, no runtime libraries: serves the site and passes AI requests to a supplier |
| `specs/` | What the product must do. `specs/api` and `specs/database` hold contracts |
| `docs/` | Architecture, configuration, deployment, AI tools |
| `.agents/skills/` | Step-by-step guides for repeated work. Use the one that fits before you start |
| `.agents/roles/` | Points of view for reviews and debates |
| `tests/ui/`, `server/src/test/` | Tests |

## Commands
```
mvn -f server package                                       # build and test the server
java -jar server/target/learn-server.jar config/learn.properties   # run, then open http://localhost:8080
pytest tests/ui                                             # test the site in a browser, without network or keys
node tools/build-catalog.mjs                                # after any change in web/content/courses
python tools/sync-agents.py                                 # after any change in .agents/roles
npx prettier@3.10.2 --write web tools tests                 # format
```

## Rules that must hold
- **No supplier names in the product.** A supplier's format may appear only in `server/src/main/java/learn/model/`, and its name also in the AI models page and in settings.
- **Keys stay on the server**, in environment variables. Never in a file, the browser, a log or a test.
- **AI goes through `AI.ask` or `AI.json`.** They apply the switch, the daily limit and the filter for secrets. Never call a model from anywhere else.
- **Data goes through `DB`.** No screen touches `localStorage` itself. The one exception is a person's own answers, saved by `save()` in `app.js`.
- **AI output and typed text are untrusted.** Show them with `textContent` or `esc()`. Never put them into HTML as they are.
- **The person decides before the AI speaks.** Nothing sent to a model or shown on screen may give away the answer first.
- **AI drafts are labelled**, and nobody approves their own content.
- **Privacy:** no screen, report, export or log shows one person's answers or scores to another person. Groups under five people are left out.
- **Honesty:** sample data is labelled on every screen that uses it. Never invent results, users or statistics.
- **Plain English**, short sentences. Buttons say what happens. No emoji. No childish game elements.
- **Everyone can use it:** 390 px wide without sideways scroll, keyboard, contrast of at least 4.5 to 1, and reduced motion.

## How to work
- Keep changes small. Match the code around you.
- A new library, framework or build step needs a line in `specs/decisions.md` first.
- Change the spec in the same commit when behaviour changes.
- Before you say that something is done: run the tests that touch it, and look at the screen at 1440 and 390 wide.
- Say plainly what you did not test.
- Commit messages: one line that says what changed, for example `Add due dates to assignments`.
