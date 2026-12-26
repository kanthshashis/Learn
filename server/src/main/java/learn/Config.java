package learn;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;

/**
 * Settings from a properties file. An environment variable with the same name wins:
 * {@code llm.maxTokens} becomes {@code LLM_MAX_TOKENS}. Secrets are read from the environment only.
 */
public final class Config {
    private final Properties file = new Properties();
    private final Map<String, String> env;

    public Config(Map<String, String> values, Map<String, String> env) {
        file.putAll(values);
        this.env = env;
    }

    public static Config load(Path path) throws IOException {
        Config config = new Config(Map.of(), System.getenv());
        if (Files.exists(path)) {
            try (var in = Files.newBufferedReader(path)) {
                config.file.load(in);
            }
        }
        return config;
    }

    public String get(String key, String fallback) {
        String fromEnv = env.get(envName(key));
        if (fromEnv != null && !fromEnv.isBlank()) return fromEnv.trim();
        String fromFile = file.getProperty(key, "").trim();
        return fromFile.isEmpty() ? fallback : fromFile;
    }

    public int number(String key, int fallback) {
        String value = get(key, "");
        if (value.isEmpty()) return fallback;
        try {
            return Integer.parseInt(value);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException(key + " must be a whole number, but it is \"" + value + "\"");
        }
    }

    public boolean flag(String key, boolean fallback) {
        return Boolean.parseBoolean(get(key, "" + fallback));
    }

    /** A secret. It is never read from the file, so that it can't be committed by mistake. */
    public String secret(String envName) {
        String value = env.get(envName);
        return value == null ? "" : value.trim();
    }

    static String envName(String key) {
        return key.replaceAll("([a-z])([A-Z])", "$1_$2").replace('.', '_').toUpperCase(Locale.ROOT);
    }
}
