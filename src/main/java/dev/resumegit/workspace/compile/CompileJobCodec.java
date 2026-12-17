package dev.resumegit.workspace.compile;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.UUID;

/** Keeps resume source out of Kafka; only job metadata travels through the broker. */
public final class CompileJobCodec {

    private CompileJobCodec() {
    }

    public static String request(UUID id, CompilerEngine engine) {
        return id + "\n" + engine.name();
    }

    public static Request parseRequest(String value) {
        String[] fields = value.split("\\n", -1);
        if (fields.length != 2) {
            throw new IllegalArgumentException("Malformed compile request");
        }
        return new Request(UUID.fromString(fields[0]), CompilerEngine.valueOf(fields[1]));
    }

    public static String result(UUID id, CompileState state, String message) {
        String safeMessage = Base64.getEncoder().encodeToString(message.getBytes(StandardCharsets.UTF_8));
        return id + "\n" + state.name() + "\n" + safeMessage;
    }

    public static Result parseResult(String value) {
        String[] fields = value.split("\\n", 3);
        if (fields.length != 3) {
            throw new IllegalArgumentException("Malformed compile result");
        }
        String message = new String(Base64.getDecoder().decode(fields[2]), StandardCharsets.UTF_8);
        return new Result(UUID.fromString(fields[0]), CompileState.valueOf(fields[1]), message);
    }

    public record Request(UUID id, CompilerEngine engine) {
    }

    public record Result(UUID id, CompileState state, String message) {
    }
}
