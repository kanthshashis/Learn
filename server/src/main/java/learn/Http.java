package learn;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;

/** Answers, safety headers and error handling shared by every address. */
final class Http {
    private static final String CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            + "font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'";

    interface Work {
        void run(HttpExchange x) throws Exception;
    }

    private Http() {}

    static HttpHandler guard(String method, Work work) {
        return x -> {
            var headers = x.getResponseHeaders();
            headers.set("X-Content-Type-Options", "nosniff");
            headers.set("Referrer-Policy", "no-referrer");
            headers.set("X-Frame-Options", "SAMEORIGIN");
            headers.set("Content-Security-Policy", CSP);
            String asked = x.getRequestMethod();
            try {
                if (asked.equals(method) || method.equals("GET") && asked.equals("HEAD")) work.run(x);
                else error(x, 405, "method");
            } catch (Exception e) {
                System.err.println(Instant.now() + " " + x.getRequestURI().getPath() + " " + e);
                if (x.getResponseCode() < 0) error(x, 500, "server");
            } finally {
                x.close();
            }
        };
    }

    static void error(HttpExchange x, int status, String code) throws IOException {
        json(x, status, Map.of("error", code));
    }

    static void json(HttpExchange x, int status, Object body) throws IOException {
        byte[] bytes = Json.write(body).getBytes(StandardCharsets.UTF_8);
        x.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        x.getResponseHeaders().set("Cache-Control", "no-store");
        boolean head = x.getRequestMethod().equals("HEAD");
        x.sendResponseHeaders(status, head ? -1 : bytes.length);
        if (!head) {
            try (var out = x.getResponseBody()) {
                out.write(bytes);
            }
        }
    }
}
