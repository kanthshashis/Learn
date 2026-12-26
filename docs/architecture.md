# Architecture

```mermaid
flowchart LR
  P[Person's browser] -->|HTTPS| S[Sign-in proxy, later]
  S --> L[Learn server, Java 21]
  L -->|files| W[web/]
  L -->|/api/ai| R[Providers]
  R --> O[OpenAI, Azure, Ollama, other compatible services]
  R --> G[Gemini]
  L -.planned.-> D[(PostgreSQL)]
```

## The site
Plain scripts, loaded in order by `web/index.html`. Each file makes one global object.

| File | Global | Job |
|---|---|---|
| `js/core/store.js` | `DB` | All shared data, roles, permissions, audit |
| `js/core/ai.js` | `AI` | Connection to the model, filter for secrets, limits, coach |
| `content/*.js` | `COURSES`, `CASES`, `FRIDAYS`... | Starter pack |
| `js/ui/kit.js`, `js/ui/stage.js` | `KIT`, `REPLAY` | Helpers for course pages, and step-by-step pictures |
| `js/ui/space.js` | `SPACE` | Decides between the 3D and the flat picture, and loads `js/scene/world.js` |
| `js/features/review.js` | `TRIAL` | Prompts and rules of "Review a change" |
| `js/features/desk.js` | `DESK` | Code sheets and pictures of what happens |
| `js/features/studio.js` | `STUDIO(X)` | Content studio |
| `js/features/enterprise.js` | `ENTERPRISE(X)` | Achievements, paths, reports, administration, search |
| `js/features/app.js` | | Lessons, labs, cases, sessions, and the start of everything |

- **Pages** are the part of the address after `#`. `draw()` in `app.js` finds the page and writes it as HTML text. `ENT.view` handles the pages of `enterprise.js` and `studio.js`.
- **Clicks** are caught once for the whole page: `data-a="name"` in `app.js`, `data-e="name"` in `studio.js` and `enterprise.js`.
- **`X`** is the set of helpers that `app.js` gives to the other two.
- **Escaping:** a page is built as text, so every value that a person or a model wrote goes through `esc()`.
- **Course chapters** load when a course is opened. `catalog.js` holds only titles and cases, and is made by a tool.

## Data today
| Where | What |
|---|---|
| `learn-ent:*` in the browser | Everything behind `DB`: settings, content, assignments, audit |
| `learn-portal` in the browser | A person's own answers |

`DB.get(table)` answers at once from memory, and `DB.adapter` reads and writes. Replacing the adapter is how the database arrives.

## The server
| Class | Job |
|---|---|
| `Main` | Starts everything. A wrong setting stops the start with a clear message |
| `Config` | Settings file, then environment. Keys only from the environment |
| `StaticFiles` | The site. Known file types, only inside `web/` |
| `ChatHandler` | Checks who, size, origin and limits, then asks the model |
| `model.Providers` | Which supplier and model answer which task |
| `model.ModelProvider` | One supplier. `ChatCompletionsProvider` and `GeminiProvider` |
| `DailyLimit` | Requests for each person and day, in memory |

One request uses one virtual thread. At most `llm.maxAtOnce` questions run at the same time.

## A page that hosts the site itself
A page can offer its own model instead of the server: set `window.LEARN_MODEL_HOST = async () => ask`, where `ask(messages, options)` returns `{ text }`. The tests use this.
