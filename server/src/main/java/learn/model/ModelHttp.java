package learn.model;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import learn.Json;
import learn.model.ModelException.Kind;

/** Sends JSON to a supplier and sorts the failures. */
final class ModelHttp {
    private final HttpClient client;
    private final Duration timeout;

    ModelHttp(HttpClient client, Duration timeout) {
        this.client = client;
        this.timeout = timeout;
    }

    Object post(String url, Map<String, String> headers, Object body) throws ModelException, InterruptedException {
        var request = HttpRequest.newBuilder(URI.create(url)).timeout(timeout).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(Json.write(body)));
        headers.forEach(request::header);
        HttpResponse<String> response;
        try {
            response = client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        } catch (IOException e) {
            throw new ModelException(Kind.UNAVAILABLE, e.toString());
        }
        int status = response.statusCode();
        if (status == 429) throw new ModelException(Kind.BUSY, "status 429");
        if (status != 200) throw new ModelException(Kind.UNAVAILABLE, "status " + status + ": " + reason(response.body()));
        try {
            return Json.read(response.body());
        } catch (IllegalArgumentException e) {
            throw new ModelException(Kind.UNAVAILABLE, "the answer was not JSON");
        }
    }

    /** The supplier's own words for the log, such as "model not found". Kept short, on one line. */
    private static String reason(String body) {
        String text = body;
        try {
            if (Json.read(body) instanceof Map<?, ?> map && map.get("error") instanceof Map<?, ?> error && error.get("message") instanceof String message) text = message;
        } catch (IllegalArgumentException e) {
            /* not JSON: use the body as it is */
        }
        text = text.replaceAll("\\s+", " ").strip();
        return text.length() > 200 ? text.substring(0, 200) : text;
    }
}
