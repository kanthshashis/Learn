package learn;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

/**
 * Counts AI requests for each person for the current day, in memory.
 * With more than one server, move the count to the database (see specs/database/schema.sql, table ai_usage).
 */
public final class DailyLimit {
    private final int max;
    private final Map<String, Integer> used = new HashMap<>();
    private LocalDate day = LocalDate.now();

    public DailyLimit(int max) {
        this.max = max;
    }

    public synchronized boolean allow(String person) {
        LocalDate today = LocalDate.now();
        if (!today.equals(day)) {
            day = today;
            used.clear();
        }
        int count = used.getOrDefault(person, 0);
        if (count >= max) return false;
        used.put(person, count + 1);
        return true;
    }
}
