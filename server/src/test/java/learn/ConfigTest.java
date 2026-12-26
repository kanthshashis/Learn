package learn;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Map;
import org.junit.jupiter.api.Test;

class ConfigTest {
    @Test
    void environmentWinsOverTheFile() {
        var config = new Config(Map.of("llm.maxTokens", "100", "server.port", "9000"), Map.of("LLM_MAX_TOKENS", "200"));
        assertEquals(200, config.number("llm.maxTokens", 1));
        assertEquals(9000, config.number("server.port", 1));
        assertEquals(1, config.number("not.set", 1));
    }

    @Test
    void namesTheSettingThatIsWrong() {
        var config = new Config(Map.of("server.port", "80a"), Map.of());
        var error = assertThrows(IllegalArgumentException.class, () -> config.number("server.port", 1));
        assertTrue(error.getMessage().contains("server.port"));
    }

    @Test
    void aSecretInTheFileIsIgnored() {
        assertEquals("", new Config(Map.of("OPENAI_API_KEY", "k"), Map.of()).secret("OPENAI_API_KEY"));
    }
}
