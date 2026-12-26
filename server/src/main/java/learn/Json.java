package learn;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** A small JSON reader and writer, so that the server needs no libraries. */
public final class Json {
    private final String s; private int i;
    private Json(String s) { this.s = s; }
    public static Object read(String s) { Json j = new Json(s); Object v = j.value(0); j.ws(); if (j.i != s.length()) throw j.bad(); return v; }
    private RuntimeException bad() { return new IllegalArgumentException("JSON error at " + i); }
    private void ws() { while (i < s.length() && " \t\r\n".indexOf(s.charAt(i)) >= 0) i++; }
    private char ch() { if (i >= s.length()) throw bad(); return s.charAt(i); }
    private Object value(int depth) {
        if (depth > 60) throw bad(); ws(); char c = ch();
        if (c == '"') return str();
        if (c == '{') { Map<String, Object> m = new LinkedHashMap<>(); i++; ws(); if (ch() == '}') { i++; return m; } while (true) { ws(); if (ch() != '"') throw bad(); String k = str(); ws(); if (ch() != ':') throw bad(); i++; m.put(k, value(depth + 1)); ws(); char d = ch(); i++; if (d == '}') return m; if (d != ',') throw bad(); } }
        if (c == '[') { List<Object> l = new ArrayList<>(); i++; ws(); if (ch() == ']') { i++; return l; } while (true) { l.add(value(depth + 1)); ws(); char d = ch(); i++; if (d == ']') return l; if (d != ',') throw bad(); } }
        for (String w : new String[] {"true", "false", "null"}) if (s.startsWith(w, i)) { i += w.length(); return w.equals("null") ? null : w.equals("true"); }
        int a = i; while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++; if (a == i) throw bad(); return Double.parseDouble(s.substring(a, i));
    }
    private String str() {
        var b = new StringBuilder(); i++;
        while (true) { char c = ch(); i++; if (c == '"') return b.toString(); if (c != '\\') { b.append(c); continue; } char e = ch(); i++;
            switch (e) { case 'n' -> b.append('\n'); case 't' -> b.append('\t'); case 'r' -> b.append('\r'); case 'b' -> b.append('\b'); case 'f' -> b.append('\f'); case '"', '\\', '/' -> b.append(e); case 'u' -> { if (i + 4 > s.length()) throw bad(); b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; } default -> throw bad(); } }
    }
    public static String write(Object o) { var b = new StringBuilder(); write(o, b); return b.toString(); }
    private static void write(Object o, StringBuilder b) {
        switch (o) {
            case null -> b.append("null");
            case String t -> { b.append('"'); for (int k = 0; k < t.length(); k++) { char c = t.charAt(k); switch (c) { case '"' -> b.append("\\\""); case '\\' -> b.append("\\\\"); case '\n' -> b.append("\\n"); case '\r' -> b.append("\\r"); case '\t' -> b.append("\\t"); default -> { if (c < 0x20 || c == 0x2028 || c == 0x2029) b.append(String.format("\\u%04x", (int) c)); else b.append(c); } } } b.append('"'); }
            case Map<?, ?> m -> { b.append('{'); boolean f = true; for (var e : m.entrySet()) { if (!f) b.append(','); f = false; write(e.getKey().toString(), b); b.append(':'); write(e.getValue(), b); } b.append('}'); }
            case List<?> l -> { b.append('['); for (int k = 0; k < l.size(); k++) { if (k > 0) b.append(','); write(l.get(k), b); } b.append(']'); }
            default -> b.append(o);
        }
    }
}
