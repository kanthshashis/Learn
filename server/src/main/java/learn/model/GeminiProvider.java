package learn.model;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import learn.model.ModelException.Kind;

/** Google Gemini, through its own generateContent format. */
final class GeminiProvider implements ModelProvider {

    /** @param thinkingLevel such as "low", or empty to leave it to the model */
    record Settings(String baseUrl, String apiKey, int maxTokens, String thinkingLevel, boolean jsonMode) {}

    private final ModelHttp http;
    private final Settings settings;

    GeminiProvider(ModelHttp http, Settings settings) {
        this.http = http;
        this.settings = settings;
    }

    @Override
    public String answer(ChatRequest request) throws ModelException, InterruptedException {
        List<Object> contents = new ArrayList<>();
        for (var message : request.messages()) {
            contents.add(Map.of("role", message.role().equals("assistant") ? "model" : "user", "parts", List.of(Map.of("text", message.content()))));
        }
        Map<String, Object> generation = new LinkedHashMap<>();
        generation.put("maxOutputTokens", settings.maxTokens());
        if (!settings.thinkingLevel().isEmpty()) generation.put("thinkingConfig", Map.of("thinkingLevel", settings.thinkingLevel()));
        if (request.json() && settings.jsonMode()) generation.put("responseMimeType", "application/json");
        String model = URLEncoder.encode(request.model(), StandardCharsets.UTF_8);
        Object answer = http.post(settings.baseUrl() + "/models/" + model + ":generateContent", Map.of("x-goog-api-key", settings.apiKey()),
                Map.of("contents", contents, "generationConfig", generation));
        return text(answer);
    }

    private static String text(Object answer) throws ModelException {
        if (!(answer instanceof Map<?, ?> map)) return "";
        if (map.get("promptFeedback") instanceof Map<?, ?> feedback && feedback.get("blockReason") != null) throw new ModelException(Kind.REFUSED, "blocked");
        if (!(map.get("candidates") instanceof List<?> candidates && !candidates.isEmpty() && candidates.get(0) instanceof Map<?, ?> first)) return "";
        StringBuilder text = new StringBuilder();
        if (first.get("content") instanceof Map<?, ?> content && content.get("parts") instanceof List<?> parts) {
            for (Object part : parts) {
                /* Parts marked "thought" are the model's own notes, not the answer. */
                if (part instanceof Map<?, ?> p && !Boolean.TRUE.equals(p.get("thought")) && p.get("text") instanceof String s) text.append(s);
            }
        }
        if (text.isEmpty() && first.get("finishReason") instanceof String reason && !reason.equals("STOP") && !reason.equals("MAX_TOKENS")) throw new ModelException(Kind.REFUSED, reason);
        return text.toString();
    }
}
