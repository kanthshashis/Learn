package learn;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import learn.model.Providers;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The whole server, with a stand-in for the model supplier. No network is needed. */
class ServerTest {
    record Seen(String path, Map<String, List<String>> headers, Map<?, ?> body) {}

    private static final String CHAT_ANSWER = "{\"choices\":[{\"message\":{\"content\":\"Hello नमस्ते\"}}]}";
    private static final String GEMINI_ANSWER = "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"notes\",\"thought\":true},{\"text\":\"Hello\"}]},\"finishReason\":\"STOP\"}]}";

    @TempDir Path folder;
    private final List<Seen> seen = new CopyOnWriteArrayList<>();
    private final HttpClient http = HttpClient.newHttpClient();
    private volatile int status = 200;
    private volatile String answer = CHAT_ANSWER;
    private HttpServer supplier;
    private HttpServer server;

    @BeforeEach
    void startSupplier() throws Exception {
        Files.writeString(folder.resolve("index.html"), "<h1>Learn</h1>");
        Files.writeString(folder.resolve("secret.properties"), "x=1");
        supplier = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        supplier.createContext("/", x -> {
            seen.add(new Seen(x.getRequestURI().toString(), Map.copyOf(x.getRequestHeaders()), (Map<?, ?>) Json.read(new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8))));
            byte[] bytes = answer.getBytes(StandardCharsets.UTF_8);
            x.sendResponseHeaders(status, bytes.length);
            x.getResponseBody().write(bytes);
            x.close();
        });
        supplier.start();
    }

    @AfterEach
    void stop() {
        supplier.stop(0);
        if (server != null) server.stop(0);
    }

    private void start(Map<String, String> settings, Map<String, String> env) throws Exception {
        var all = new HashMap<>(Map.of("server.port", "0", "site.folder", folder.toString()));
        all.putAll(settings);
        var config = new Config(all, env);
        server = Main.start(config, new Providers(config));
    }

    private String supplierUrl(String path) {
        return "http://127.0.0.1:" + supplier.getAddress().getPort() + path;
    }

    private HttpResponse<String> send(String method, String path, String body, String... headers) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + server.getAddress().getPort() + path))
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        if (body != null) request.header("Content-Type", "application/json");
        if (headers.length > 0) request.headers(headers);
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> ask(String task) throws Exception {
        return send("POST", "/api/ai/chat", "{\"task\":\"" + task + "\",\"json\":true,\"model\":\"from-the-browser\",\"messages\":[{\"role\":\"user\",\"content\":\"Hi\"},{\"role\":\"assistant\",\"content\":\"Yes?\"},{\"role\":\"user\",\"content\":\"Go\"}]}");
    }

    @Test
    void openAi() throws Exception {
        start(Map.of("llm.provider", "openai", "llm.model", "big", "llm.model.coach", "small", "llm.jsonMode", "true", "openai.baseUrl", supplierUrl("/v1/")), Map.of("OPENAI_API_KEY", "k1"));
        var response = ask("coach");
        assertEquals(200, response.statusCode());
        assertEquals("Hello नमस्ते", ((Map<?, ?>) Json.read(response.body())).get("text"));
        ask("review");
        assertEquals("/v1/chat/completions", seen.get(0).path());
        assertEquals(List.of("Bearer k1"), seen.get(0).headers().get("Authorization"));
        assertEquals("small", seen.get(0).body().get("model"));
        assertEquals("big", seen.get(1).body().get("model"));
        assertTrue(seen.get(0).body().containsKey("max_completion_tokens"));
        assertFalse(seen.get(0).body().containsKey("max_tokens"));
        assertEquals(Map.of("type", "json_object"), seen.get(0).body().get("response_format"));
    }

    @Test
    void gemini() throws Exception {
        answer = GEMINI_ANSWER;
        start(Map.of("llm.provider", "gemini", "llm.model", "flash", "llm.reasoningEffort", "low", "gemini.baseUrl", supplierUrl("/v1beta")), Map.of("GEMINI_API_KEY", "k2"));
        assertEquals("{\"text\":\"Hello\"}", ask("create").body());
        var call = seen.get(0);
        assertEquals("/v1beta/models/flash:generateContent", call.path());
        assertEquals(List.of("k2"), call.headers().get("X-goog-api-key"));
        assertEquals("model", ((Map<?, ?>) ((List<?>) call.body().get("contents")).get(1)).get("role"));
        assertEquals(Map.of("thinkingLevel", "low"), ((Map<?, ?>) call.body().get("generationConfig")).get("thinkingConfig"));
    }

    @Test
    void azureAndACompatibleService() throws Exception {
        start(Map.of("llm.provider", "azure", "llm.model", "deployment", "azure.baseUrl", supplierUrl("/openai/v1"), "llm.provider.coach", "compatible", "llm.model.coach", "local", "compatible.baseUrl", supplierUrl("/v1")), Map.of("AZURE_OPENAI_API_KEY", "k3"));
        ask("review");
        ask("coach");
        assertEquals("/openai/v1/chat/completions", seen.get(0).path());
        assertEquals(List.of("k3"), seen.get(0).headers().get("Api-key"));
        assertEquals("local", seen.get(1).body().get("model"));
        assertTrue(seen.get(1).body().containsKey("max_tokens"));
        assertFalse(seen.get(1).headers().containsKey("Authorization"));
    }

    @Test
    void failuresHaveClearAnswers() throws Exception {
        start(Map.of("llm.provider", "compatible", "llm.model", "m", "compatible.baseUrl", supplierUrl("/v1")), Map.of());
        status = 429;
        assertEquals(429, ask("coach").statusCode());
        status = 404;
        answer = "{\"error\":{\"message\":\"no such model\"}}";
        var response = ask("coach");
        assertEquals(502, response.statusCode());
        assertFalse(response.body().contains("no such model"), "the supplier's words stay in the log");
        status = 200;
        answer = "{\"choices\":[{\"message\":{\"refusal\":\"No\"}}]}";
        assertEquals(403, ask("coach").statusCode());
        answer = "not json";
        assertEquals(502, ask("coach").statusCode());
    }

    @Test
    void geminiRefusals() throws Exception {
        start(Map.of("llm.provider", "gemini", "llm.model", "flash", "gemini.baseUrl", supplierUrl("/v1beta")), Map.of("GEMINI_API_KEY", "k"));
        answer = "{\"promptFeedback\":{\"blockReason\":\"SAFETY\"}}";
        assertEquals(403, ask("coach").statusCode());
        answer = "{\"candidates\":[{\"finishReason\":\"SAFETY\"}]}";
        assertEquals(403, ask("coach").statusCode());
        answer = "{\"candidates\":[{\"finishReason\":\"MAX_TOKENS\"}]}";
        assertEquals("{\"text\":\"\"}", ask("coach").body());
    }

    @Test
    void guardsTheGateway() throws Exception {
        start(Map.of("llm.provider", "compatible", "llm.model", "m", "compatible.baseUrl", supplierUrl("/v1"), "llm.maxPerPersonPerDay", "1", "auth.header", "X-User"), Map.of());
        String ok = "{\"messages\":[{\"role\":\"user\",\"content\":\"Hi\"}]}";
        assertEquals(401, send("POST", "/api/ai/chat", ok).statusCode());
        assertEquals(403, send("POST", "/api/ai/chat", ok, "Origin", "https://other.example", "X-User", "a").statusCode());
        for (String bad : List.of("[]", "{}", "{", "{\"messages\":[]}", "{\"messages\":[{\"role\":\"system\",\"content\":\"x\"}]}")) assertEquals(400, send("POST", "/api/ai/chat", bad, "X-User", "a").statusCode(), bad);
        assertEquals(413, send("POST", "/api/ai/chat", "\"" + "x".repeat(200_001) + "\"", "X-User", "a").statusCode());
        assertEquals(405, send("GET", "/api/ai/chat", null).statusCode());
        assertEquals(200, send("POST", "/api/ai/chat", ok, "X-User", "a").statusCode());
        var limited = send("POST", "/api/ai/chat", ok, "X-User", "a");
        assertEquals(429, limited.statusCode());
        assertEquals("{\"error\":\"daily limit\"}", limited.body());
        assertEquals(200, send("POST", "/api/ai/chat", ok, "X-User", "b").statusCode());
    }

    @Test
    void servesTheSiteAndNothingElse() throws Exception {
        start(Map.of(), Map.of());
        var home = send("GET", "/", null);
        assertEquals("<h1>Learn</h1>", home.body());
        assertTrue(home.headers().firstValue("Content-Security-Policy").isPresent());
        for (String path : List.of("/secret.properties", "/..%2f..%2fetc/passwd", "/missing.js", "/api/other")) assertEquals(404, send("GET", path, null).statusCode(), path);
        assertEquals("{\"ok\":true}", send("GET", "/api/health", null).body());
        assertTrue(send("GET", "/api/ai/health", null).body().contains("\"ok\":false"));
        assertEquals(503, ask("coach").statusCode());
    }

    @Test
    void explainsMissingSettings() {
        for (var settings : List.of(Map.of("llm.provider", "openai", "llm.model", "m"), Map.of("llm.provider", "azure", "llm.model", "m"), Map.of("llm.provider", "other", "llm.model", "m"), Map.of("llm.provider", "ollama"))) {
            var error = assertThrows(IllegalArgumentException.class, () -> new Providers(new Config(settings, Map.of())));
            assertFalse(error.getMessage().isBlank());
        }
    }
}
