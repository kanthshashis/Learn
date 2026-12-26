package learn;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.file.Path;
import java.util.Map;
import java.util.concurrent.Executors;
import learn.model.Providers;

/** Starts the server. Run it from the folder that holds web/, with the settings file as the only argument. */
public final class Main {
    public static void main(String[] args) throws IOException {
        try {
            Config config = Config.load(Path.of(args.length > 0 ? args[0] : "config/learn.properties"));
            Providers providers = new Providers(config);
            HttpServer server = start(config, providers);
            System.out.println("Learn is running on port " + server.getAddress().getPort()
                    + (providers.ready() ? ", AI: " + providers.provider() + ", " + providers.model() : ", without AI: set llm.provider and llm.model"));
        } catch (IllegalArgumentException e) {
            System.err.println("Learn can't start. " + e.getMessage());
            System.exit(1);
        }
    }

    static HttpServer start(Config config, Providers providers) throws IOException {
        ChatHandler chat = new ChatHandler(config, providers);
        StaticFiles files = new StaticFiles(Path.of(config.get("site.folder", "web")));
        var server = HttpServer.create(new InetSocketAddress(config.get("server.address", "127.0.0.1"), config.number("server.port", 8080)), 0);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/api/health", Http.guard("GET", x -> Http.json(x, 200, Map.of("ok", true))));
        server.createContext("/api/ai/health", Http.guard("GET", x -> Http.json(x, 200, Map.of("ok", providers.ready(), "provider", providers.provider(), "model", providers.model()))));
        server.createContext("/api/ai/chat", Http.guard("POST", chat::handle));
        server.createContext("/api/", Http.guard("GET", x -> Http.error(x, 404, "not found")));
        server.createContext("/", Http.guard("GET", files::handle));
        server.start();
        return server;
    }

    private Main() {}
}
