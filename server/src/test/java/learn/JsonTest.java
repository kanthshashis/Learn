package learn;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class JsonTest {
    @Test
    void readsWhatItWrites() {
        String hard = "quote \" slash \\ line\n tab\t नमस्ते 😀 </script>\u2028";
        Object value = Map.of("a", List.of(hard, true, Map.of()));
        assertEquals(value, Json.read(Json.write(value)));
    }

    @Test
    void rejectsBrokenText() {
        for (String bad : List.of("", "{", "[1,]", "{\"a\":}", "{} x", "\"open", "[".repeat(100))) {
            assertThrows(IllegalArgumentException.class, () -> Json.read(bad), bad);
        }
    }
}
