# Working on this code with an AI tool

You can use any of them, and change between them. They all read the same instructions.

| Tool | Instructions | Skills | Roles |
|---|---|---|---|
| OpenAI Codex | `AGENTS.md` | `.agents/skills` | `.codex/agents` |
| Gemini CLI | `GEMINI.md`, which loads `AGENTS.md` | `.agents/skills` | `.gemini/agents` |
| GitHub Copilot | `.github/copilot-instructions.md`, which points to `AGENTS.md` | `.agents/skills` | `.github/agents` |
| Any other tool or a plain chat | Ask it to read `AGENTS.md` first | Ask it to read the skill | Paste the role |

`AGENTS.md`, `.agents/skills` and `.agents/roles` are the originals. The role files of each tool are made by `tools/sync-agents.py`. Another tool with its own file name needs only one line that points to `AGENTS.md`.

## Good first requests
- "Read AGENTS.md and specs/backlog.md. Tell me what you would do first and why. Do not change anything."
- "Use the skill connect-single-sign-on. Our company uses Microsoft Entra ID. Start with step 1 and ask me what you need."
- "Use the skill add-a-course for a course about API versioning. Show me the outline before you write."
- "Use the skill debate-a-decision: should we move the server to Spring Boot now or with the database?"
- "Be the reviewer role and check the last commit."

## Skills in this repository
Written for this project: `add-a-case`, `add-a-course`, `add-an-ai-feature`, `add-an-ai-supplier`, `change-the-design`, `check-and-release`, `connect-single-sign-on`, `connect-the-database`, `debate-a-decision`.

Copied unchanged, each with its licence beside it. They mention other skills of their own collections, which are not here:
| Skill | From | Licence |
|---|---|---|
| `grilling` | https://github.com/mattpocock/skills | MIT |
| `adversarial-review` | https://github.com/ziazon/zizi-skills | MIT |

## Also used while designing, not copied
Their ideas are in the specs. Install them yourself if you want them.
| Collection | Used for | Licence |
|---|---|---|
| https://github.com/betterdesignsai/betterdesigns (learning app and course page design) | Screens for learners | MIT |
| https://github.com/uxkin/agent (web design system) | Choosing a design direction | MIT |
| https://github.com/GarethManning/education-agent-skills (discussion protocols) | Team sessions | CC BY-SA 4.0 |
| https://github.com/heydamir/unslop by Damir Sokolovsky (removing the AI look) | The design of today | CC BY 4.0 |
| https://github.com/nutlope/hallmark (design rules and checker) | The tour | MIT |
| https://github.com/CloudAI-X/threejs-skills | The 3D desk | MIT |
| Product brainstorming, interface design and chart design guides that came with the tool used at the time | Product decisions, look, reports | Not ours to copy |
