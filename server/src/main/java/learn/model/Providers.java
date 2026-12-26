package learn.model;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import learn.Config;

/** Reads the settings and decides which supplier and which model answers each task. */
public final class Providers {

    /** The kinds of work that the site asks for. Each can have its own supplier and model. */
    public static final Set<String> TASKS = Set.of("coach", "review", "create", "check");

    private static final List<String> NAMES = List.of("openai", "gemini", "azure", "ollama", "compatible");

    private record Route(String provider, String model) {}

    private final Map<String, Route> routes = new HashMap<>();
    private final Map<String, ModelProvider> providers = new HashMap<>();
    private final Route main;

    public Providers(Config config) {
        String provider = config.get("llm.provider", "");
        String model = config.get("llm.model", "");
        if (provider.isEmpty()) {
            main = null;
            return;
        }
        main = new Route(provider, model);
        for (String task : TASKS) {
            String taskProvider = config.get("llm.provider." + task, provider);
            String taskModel = config.get("llm.model." + task, taskProvider.equals(provider) ? model : "");
            if (taskModel.isEmpty()) throw new IllegalArgumentException("Set llm.model" + (taskProvider.equals(provider) ? "" : "." + task) + " to a model name from " + taskProvider);
            routes.put(task, new Route(taskProvider, taskModel));
            if (!providers.containsKey(taskProvider)) providers.put(taskProvider, create(taskProvider, config));
        }
    }

    public boolean ready() {
        return main != null;
    }

    public String provider() {
        return main == null ? "" : main.provider();
    }

    public String model() {
        return main == null ? "" : main.model();
    }

    /** The supplier that answers a task. It is written to the log beside each request. */
    public String providerFor(String task) {
        return routes.get(task).provider();
    }

    public String answer(String task, List<ChatRequest.Message> messages, boolean json) throws ModelException, InterruptedException {
        Route route = routes.get(task);
        return providers.get(route.provider()).answer(new ChatRequest(route.model(), messages, json));
    }

    /* To add a supplier with its own format: write a ModelProvider, add its name to NAMES and one case here. */
    private static ModelProvider create(String name, Config config) {
        var http = new ModelHttp(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build(), Duration.ofSeconds(config.number("llm.timeoutSeconds", 120)));
        int maxTokens = config.number("llm.maxTokens", 8000);
        boolean jsonMode = config.flag("llm.jsonMode", false);
        String effort = config.get("llm.reasoningEffort", "");
        return switch (name) {
            case "openai" -> chat(http, address(config, name, "https://api.openai.com/v1"), bearer(needed(config, "OPENAI_API_KEY", name)), config.get("openai.tokenField", "max_completion_tokens"), maxTokens, effort, jsonMode);
            case "azure" -> chat(http, address(config, name, ""), Map.of("api-key", needed(config, "AZURE_OPENAI_API_KEY", name)), config.get("azure.tokenField", "max_completion_tokens"), maxTokens, effort, jsonMode);
            case "ollama" -> chat(http, address(config, name, "http://localhost:11434/v1"), Map.of(), config.get("ollama.tokenField", "max_tokens"), maxTokens, effort, jsonMode);
            case "compatible" -> chat(http, address(config, name, ""), bearer(config.secret("LLM_API_KEY")), config.get("compatible.tokenField", "max_tokens"), maxTokens, effort, jsonMode);
            case "gemini" -> new GeminiProvider(http, new GeminiProvider.Settings(address(config, name, "https://generativelanguage.googleapis.com/v1beta"), needed(config, "GEMINI_API_KEY", name), maxTokens, effort, jsonMode));
            default -> throw new IllegalArgumentException("Unknown supplier \"" + name + "\". Use one of " + NAMES);
        };
    }

    private static ModelProvider chat(ModelHttp http, String baseUrl, Map<String, String> headers, String tokenField, int maxTokens, String effort, boolean jsonMode) {
        return new ChatCompletionsProvider(http, new ChatCompletionsProvider.Settings(baseUrl, headers, tokenField, maxTokens, effort, jsonMode));
    }

    private static Map<String, String> bearer(String key) {
        return key.isEmpty() ? Map.of() : Map.of("Authorization", "Bearer " + key);
    }

    private static String address(Config config, String name, String usual) {
        String url = config.get(name + ".baseUrl", usual).replaceAll("/+$", "");
        if (!url.startsWith("https://") && !url.startsWith("http://")) throw new IllegalArgumentException("Set " + name + ".baseUrl to the address of the service");
        return url;
    }

    private static String needed(Config config, String variable, String name) {
        String key = config.secret(variable);
        if (key.isEmpty()) throw new IllegalArgumentException("The environment variable " + variable + " is empty. It holds the key for " + name);
        return key;
    }
}
