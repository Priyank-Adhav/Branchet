package dev.resumegit.workspace.compile;

import java.util.UUID;

public record CompileSubmission(String source, CompilerEngine engine, UUID projectId) {
    public CompileSubmission(String source, CompilerEngine engine) {
        this(source, engine, null);
    }
}
