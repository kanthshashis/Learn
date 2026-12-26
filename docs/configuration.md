# Project configuration

## Order
1. Environment variable. `llm.maxTokens` becomes `LLM_MAX_TOKENS`, `openai.baseUrl` becomes `OPENAI_BASE_URL`
2. Settings file: `config/learn.properties`, or the file named as the first argument
3. The usual value below

**Keys come from the environment only.** A key in the file is ignored.

## Choose an AI supplier
Model names change often, so take the current name from your supplier.

**OpenAI**
```
export OPENAI_API_KEY=...
llm.provider=openai
llm.model=<strong model>
llm.model.coach=<fast model>
llm.model.check=<fast model>
```

**Google Gemini**
```
export GEMINI_API_KEY=...
llm.provider=gemini
llm.model=<strong model>
llm.model.coach=<fast model>
llm.model.check=<fast model>
```

**Azure OpenAI**
```
export AZURE_OPENAI_API_KEY=...
llm.provider=azure
azure.baseUrl=https://NAME.openai.azure.com/openai/v1
llm.model=<name of your deployment>
```

**A model on your own servers with Ollama** (no key, nothing leaves the company)
```
llm.provider=ollama
llm.model=<name shown by: ollama list>
```

**Anything else with an OpenAI-compatible interface**, such as vLLM, LiteLLM or a company gateway
```
export LLM_API_KEY=...            # leave it out when the service needs none
llm.provider=compatible
compatible.baseUrl=https://your-llm-service/v1
llm.model=<model name>
```

**Two suppliers at once**
```
llm.provider=openai
llm.model=<OpenAI model>
llm.provider.coach=gemini
llm.model.coach=<Gemini model>
```

In PowerShell, set a key with `$env:OPENAI_API_KEY = "..."`.

Check it: open `/api/ai/health`, then Administration, AI models, **Send a test**. The page can also write the settings for you to copy. Changing that page does not change the server.

## All settings
| Setting | Usual value | Meaning |
|---|---|---|
| `server.address` | `127.0.0.1` | `0.0.0.0` inside a container |
| `server.port` | `8080` | |
| `server.publicUrl` | | Needed only when a proxy changes the Host header, such as `https://learn.example.com` |
| `site.folder` | `web` | The site, relative to the folder where you start |
| `auth.header` | | Header with the user, written by your sign-in proxy. Empty: the network address counts as the person |
| `llm.provider` | | `openai`, `gemini`, `azure`, `ollama` or `compatible`. Empty: no AI |
| `llm.model` | | Needed when a supplier is set |
| `llm.provider.<task>`, `llm.model.<task>` | as above | `<task>`: `coach`, `review`, `create`, `check` |
| `llm.maxTokens` | `8000` | Longest answer. For models that think first, this includes the thinking |
| `llm.timeoutSeconds` | `120` | |
| `llm.maxPerPersonPerDay` | `60` | |
| `llm.maxAtOnce` | `20` | Questions at the same time, for everyone together |
| `llm.reasoningEffort` | | Such as `low`. Leave it empty when your model does not know it |
| `llm.jsonMode` | `false` | Asks the supplier for strict JSON. Not every model accepts it |
| `<provider>.baseUrl` | per supplier | Address before `/chat/completions`, or before `/models` for Gemini |
| `<provider>.tokenField` | `max_completion_tokens` for `openai` and `azure`, otherwise `max_tokens` | Change it when the service rejects the name |

| Key | For |
|---|---|
| `OPENAI_API_KEY`, `GEMINI_API_KEY`, `AZURE_OPENAI_API_KEY` | The supplier with that name |
| `LLM_API_KEY` | `compatible` |

## When it does not work
Look at the server log. Each question gives one line: task, supplier, time, result, and the supplier's own message.

| Log | Likely reason |
|---|---|
| `status 401` or `403` | Wrong key, or the key may not use this model |
| `status 404` | Wrong model name or address |
| `status 400` with a field name | Set `<provider>.tokenField`, or empty `llm.reasoningEffort` |
| `BUSY` | The supplier's limit is reached |
| `UNAVAILABLE` with a connection error | The server can't reach the internet. Behind a company proxy, start Java with `-Dhttps.proxyHost=... -Dhttps.proxyPort=...` |
| Empty answers | Raise `llm.maxTokens`, because the model used it all for thinking |

## Settings inside the site
Name, brand colour, features, sample data, the smallest group in reports and the starter pack are under Administration, Settings. Today they are saved in the browser of the person who changes them.

## Set up for development
You need JDK 21 or newer, Maven, Python 3.11 or newer for the tests, and Node 20 or newer for the tools.
```
mvn -f server package
pip install -r tests/ui/requirements.txt && playwright install chromium
pytest tests/ui
```
To change screens, start the server and reload the page. There is no build step. For AI answers without a key, use `tests/ui/fake_model.js`.
