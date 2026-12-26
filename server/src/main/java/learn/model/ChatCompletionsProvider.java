package learn.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import learn.model.ModelException.Kind;

/**
 * The "chat completions" format. OpenAI made it, and Azure OpenAI, Ollama, vLLM, LiteLLM and many other services accept it.
 */
final class ChatCompletionsProvider implements ModelProvider {

    /**
     * @param baseUrl    the address before /chat/completions
     * @param headers    sign-in headers, empty when the service needs none
     * @param tokenField max_completion_tokens for OpenAI, max_tokens for most others
     * @param effort     reasoning effort, or empty to leave it to the model
     */
    record Settings(String baseUrl, Map<String, String> headers, String tokenField, int maxTokens, String effort, boolean jsonMode) {}

    private final ModelHttp http;
    private final Settings settings;

    ChatCompletionsProvider(ModelHttp http, Settings settings) {
        this.http = http;
        this.settings = settings;
    }

    @Override
    public String answer(ChatRequest request) throws ModelException, InterruptedException {
        List<Object> messages = new ArrayList<>();
        for (var message : request.messages()) messages.add(Map.of("role", message.role(), "content", message.content()));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", request.model());
        body.put("messages", messages);
        body.put(settings.tokenField(), settings.maxTokens());
        if (!settings.effort().isEmpty()) body.put("reasoning_effort", settings.effort());
        if (request.json() && settings.jsonMode()) body.put("response_format", Map.of("type", "json_object"));
        return text(http.post(settings.baseUrl() + "/chat/completions", settings.headers(), body));
    }

    private static String text(Object answer) throws ModelException {
        if (!(answer instanceof Map<?, ?> map && map.get("choices") instanceof List<?> choices && !choices.isEmpty()
                && choices.get(0) instanceof Map<?, ?> choice && choice.get("message") instanceof Map<?, ?> message)) return "";
        if (message.get("refusal") instanceof String refusal && !refusal.isBlank()) throw new ModelException(Kind.REFUSED, "refusal");
        if (message.get("content") instanceof String text) {
            if (text.isBlank() && "content_filter".equals(choice.get("finish_reason"))) throw new ModelException(Kind.REFUSED, "content filter");
            return text;
        }
        if ("content_filter".equals(choice.get("finish_reason"))) throw new ModelException(Kind.REFUSED, "content filter");
        StringBuilder text = new StringBuilder();
        if (message.get("content") instanceof List<?> parts) {
            for (Object part : parts) if (part instanceof Map<?, ?> p && p.get("text") instanceof String s) text.append(s);
        }
        return text.toString();
    }
}
