package learn;

import com.sun.net.httpserver.HttpExchange;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.util.Map;

/** Serves the site folder: known file types only, and nothing outside the folder. */
final class StaticFiles {
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html; charset=utf-8", "js", "text/javascript; charset=utf-8", "css", "text/css; charset=utf-8",
            "svg", "image/svg+xml", "png", "image/png", "json", "application/json", "woff2", "font/woff2");

    private final Path root;

    StaticFiles(Path root) throws IOException {
        this.root = root.toRealPath();
        if (!Files.exists(this.root.resolve("index.html"))) throw new IllegalArgumentException("site.folder has no index.html: " + this.root);
    }

    void handle(HttpExchange x) throws IOException {
        String asked = x.getRequestURI().getPath();
        if (asked.endsWith("/")) asked += "index.html";
        Path file;
        try {
            file = root.resolve(asked.substring(1)).normalize();
        } catch (InvalidPathException e) {
            Http.error(x, 404, "not found");
            return;
        }
        String name = file.getFileName() == null ? "" : file.getFileName().toString();
        String type = TYPES.get(name.substring(name.lastIndexOf('.') + 1));
        if (type == null || !file.startsWith(root) || !Files.isRegularFile(file) || !file.toRealPath().startsWith(root)) {
            Http.error(x, 404, "not found");
            return;
        }
        x.getResponseHeaders().set("Content-Type", type);
        x.getResponseHeaders().set("Cache-Control", "no-cache");
        if (x.getRequestMethod().equals("HEAD")) {
            x.sendResponseHeaders(200, -1);
            return;
        }
        byte[] bytes = Files.readAllBytes(file);
        x.sendResponseHeaders(200, bytes.length == 0 ? -1 : bytes.length);
        try (var out = x.getResponseBody()) {
            out.write(bytes);
        }
    }
}
