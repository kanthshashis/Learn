# Learn

An internal learning platform for organisations: decision cases, courses, learning paths, team sessions, a content studio, reports for groups and administration. It works with OpenAI, Gemini, Azure OpenAI, a model on your own servers, any OpenAI-compatible service, or without AI.

## Start
You need JDK 21 or newer, and Maven.
```
mvn -f server package
java -jar server/target/learn-server.jar
```
Open http://localhost:8080. It runs without AI. To add a model:
```
cp config/learn.properties.example config/learn.properties     # set llm.provider and llm.model
export OPENAI_API_KEY=...                                      # or GEMINI_API_KEY
java -jar server/target/learn-server.jar config/learn.properties
```

## Documents
| | |
|---|---|
| [Configuration](docs/configuration.md) | Suppliers, keys, every setting, common problems |
| [Deployment](docs/deployment.md) | Linux server, Docker, Kubernetes, checklist |
| [Architecture](docs/architecture.md) | How the parts fit together |
| [AI tools](docs/ai-tools.md) | Working on this with Codex, Gemini, Copilot or another tool |
| [Specs](specs/) | [Product](specs/product.md), [decisions](specs/decisions.md), [AI](specs/ai.md), [content](specs/content-model.md), [roles](specs/roles-and-permissions.md), [reports](specs/game-and-reports.md), [design](specs/design.md), [API](specs/api/openapi.yaml), [database](specs/database/schema.sql) |
| [What comes next](specs/backlog.md) | |
| [Rebuild prompt](learn-rebuild-prompt.md) | One prompt for an AI tool to rebuild the product with Spring Boot, Spring AI and React |
| [AGENTS.md](AGENTS.md) | Rules for everyone who changes the code, people and AI tools |

## State
Every screen works. Sign-in, the shared database and real reports are not built: roles are a preview switch, work stays in the browser, and reports show labelled sample data.
