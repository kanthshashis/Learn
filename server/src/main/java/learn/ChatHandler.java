package learn;

import com.sun.net.httpserver.HttpExchange;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import learn.model.ChatRequest;
import learn.model.ModelException;
import learn.model.Providers;

/** POST /api/ai/chat. The contract is in specs/api/openapi.yaml. */
final class ChatHandler {
    private static final int MAX_BODY = 200_000;
    private static final int MAX_MESSAGES = 40;

    private final Config config;
    private final Providers providers;
    private final DailyLimit limit;
    private final Semaphore slots;

    ChatHandler(Config config, Providers providers) {
        this.config = config;
        this.providers = providers;
        this.limit = new DailyLimit(config.number("llm.maxPerPersonPerDay", 60));
        this.slots = new Semaphore(config.number("llm.maxAtOnce", 20));
    }

    void handle(HttpExchange x) throws IOException, InterruptedException {
        if (!providers.ready()) { Http.error(x, 503, "no model service"); return; }
        if (!sameSite(x)) { Http.error(x, 403, "origin"); return; }
        String type = x.getRequestHeaders().getFirst("Content-Type");
        if (type == null || !type.startsWith("application/json")) { Http.error(x, 415, "type"); return; }
        String person = person(x);
        if (person == null) { Http.error(x, 401, "sign in"); return; }

        byte[] raw = x.getRequestBody().readNBytes(MAX_BODY + 1);
        if (raw.length > MAX_BODY) { Http.error(x, 413, "too large"); return; }
        Map<?, ?> body;
        List<ChatRequest.Message> messages;
        try {
            body = (Map<?, ?>) Json.read(new String(raw, StandardCharsets.UTF_8));
            messages = messages(body);
        } catch (IllegalArgumentException | ClassCastException e) {
            Http.error(x, 400, "request");
            return;
        }
        String task = body.get("task") instanceof String t && Providers.TASKS.contains(t) ? t : "coach";

        if (!limit.allow(person)) { Http.error(x, 429, "daily limit"); return; }
        if (!slots.tryAcquire(5, TimeUnit.SECONDS)) { Http.error(x, 429, "busy"); return; }
        long start = System.nanoTime();
        String result = "ok";
        try {
            /* The supplier and the model come from the settings, never from the browser. */
            Http.json(x, 200, Map.of("text", providers.answer(task, messages, Boolean.TRUE.equals(body.get("json")))));
        } catch (ModelException e) {
            result = e.kind() + " (" + e.getMessage() + ")";
            switch (e.kind()) {
                case BUSY -> Http.error(x, 429, "busy");
                case REFUSED -> Http.error(x, 403, "refused");
                case UNAVAILABLE -> Http.error(x, 502, "model service");
            }
        } finally {
            slots.release();
            /* One line for each request. The text itself is never written down. */
            System.out.printf("%s task=%s provider=%s ms=%d result=%s%n", Instant.now(), task, providers.providerFor(task), (System.nanoTime() - start) / 1_000_000, result);
        }
    }

    private static List<ChatRequest.Message> messages(Map<?, ?> body) {
        if (!(body.get("messages") instanceof List<?> list) || list.isEmpty() || list.size() > MAX_MESSAGES) throw new IllegalArgumentException("messages");
        List<ChatRequest.Message> messages = new ArrayList<>();
        for (Object item : list) {
            if (!(item instanceof Map<?, ?> m) || !(m.get("content") instanceof String content) || !(m.get("role") instanceof String role)
                    || !(role.equals("user") || role.equals("assistant"))) throw new IllegalArgumentException("message");
            messages.add(new ChatRequest.Message(role, content));
        }
        return messages;
    }

    /** Browsers send Origin with a POST. A page on another site must not use this gateway. */
    private boolean sameSite(HttpExchange x) {
        String origin = x.getRequestHeaders().getFirst("Origin");
        if (origin == null || origin.equals(config.get("server.publicUrl", ""))) return true;
        try {
            return Objects.equals(URI.create(origin).getAuthority(), x.getRequestHeaders().getFirst("Host"));
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    /**
     * Who is asking. Until sign-in exists this is the network address. When a sign-in proxy stands in front,
     * set auth.header to the header that the proxy writes, and let only the proxy reach this server.
     */
    private String person(HttpExchange x) {
        String header = config.get("auth.header", "");
        if (header.isEmpty()) return x.getRemoteAddress().getAddress().getHostAddress();
        String value = x.getRequestHeaders().getFirst(header);
        return value == null || value.isBlank() ? null : value.trim();
    }
}
