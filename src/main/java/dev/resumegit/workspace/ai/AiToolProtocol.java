package dev.resumegit.workspace.ai;

import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class AiToolProtocol {
    public ToolRequest parse(String response) {
        try {
            JsonStrings json = new JsonStrings(response);
            Map<String, Object> root = json.readObject();
            if (!json.finished() || !(root.get("type") instanceof String type)) return null;
            if (type.equals("final")) {
                Object message = root.get("message");
                return new ToolRequest("final", null, Map.of("message", message instanceof String text ? text : ""));
            }
            if (!type.equals("tool_call") || !(root.get("tool") instanceof String tool)
                    || !(root.get("arguments") instanceof Map<?, ?> rawArguments)) return null;
            Map<String, String> arguments = new LinkedHashMap<>();
            rawArguments.forEach((name, value) -> {
                if (name instanceof String key && value instanceof String text) arguments.put(key, text);
            });
            return new ToolRequest("tool_call", tool, arguments);
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    public record ToolRequest(String type, String tool, Map<String, String> arguments) { }

    private static final class JsonStrings {
        private final String input;
        private int position;

        private JsonStrings(String input) {
            if (input == null || input.length() > 550_000) throw new IllegalArgumentException();
            this.input = input;
        }

        private Map<String, Object> readObject() {
            expect('{');
            Map<String, Object> values = new LinkedHashMap<>();
            skipWhitespace();
            if (take('}')) return values;
            do {
                String key = readString();
                expect(':');
                skipWhitespace();
                Object value = readValue();
                values.put(key, value);
            } while (take(','));
            expect('}');
            return values;
        }

        private Object readValue() {
            char next = peek();
            if (next == '"') return readString();
            if (next == '{') return readObject();
            if (next == '[') {
                expect('[');
                skipWhitespace();
                if (!take(']')) {
                    do { readValue(); } while (take(','));
                    expect(']');
                }
                return new Object();
            }
            int start = position;
            while (position < input.length() && ",}] \t\r\n".indexOf(input.charAt(position)) < 0) position++;
            if (start == position) throw new IllegalArgumentException();
            String literal = input.substring(start, position);
            if (!literal.equals("true") && !literal.equals("false") && !literal.equals("null")
                    && !literal.matches("-?(0|[1-9][0-9]*)(\\.[0-9]+)?([eE][+-]?[0-9]+)?"))
                throw new IllegalArgumentException();
            return new Object();
        }

        private String readString() {
            expect('"');
            StringBuilder value = new StringBuilder();
            while (position < input.length()) {
                char current = input.charAt(position++);
                if (current == '"') return value.toString();
                if (current < 0x20) throw new IllegalArgumentException();
                if (current != '\\') {
                    value.append(current);
                    continue;
                }
                if (position >= input.length()) throw new IllegalArgumentException();
                char escaped = input.charAt(position++);
                switch (escaped) {
                    case '"', '\\', '/' -> value.append(escaped);
                    case 'b' -> value.append('\b');
                    case 'f' -> value.append('\f');
                    case 'n' -> value.append('\n');
                    case 'r' -> value.append('\r');
                    case 't' -> value.append('\t');
                    case 'u' -> {
                        if (position + 4 > input.length()) throw new IllegalArgumentException();
                        try {
                            value.append((char) Integer.parseInt(input.substring(position, position + 4), 16));
                        } catch (NumberFormatException exception) {
                            throw new IllegalArgumentException();
                        }
                        position += 4;
                    }
                    default -> throw new IllegalArgumentException();
                }
            }
            throw new IllegalArgumentException();
        }

        private boolean take(char expected) {
            skipWhitespace();
            if (position < input.length() && input.charAt(position) == expected) {
                position++;
                skipWhitespace();
                return true;
            }
            return false;
        }

        private void expect(char expected) {
            skipWhitespace();
            if (position >= input.length() || input.charAt(position) != expected) throw new IllegalArgumentException();
            position++;
            skipWhitespace();
        }

        private char peek() {
            skipWhitespace();
            if (position >= input.length()) throw new IllegalArgumentException();
            return input.charAt(position);
        }

        private void skipWhitespace() {
            while (position < input.length() && Character.isWhitespace(input.charAt(position))) position++;
        }

        private boolean finished() {
            skipWhitespace();
            return position == input.length();
        }
    }
}
