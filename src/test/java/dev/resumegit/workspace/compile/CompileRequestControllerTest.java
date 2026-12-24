package dev.resumegit.workspace.compile;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CompileRequestControllerTest {

    private final CompileRequestController controller = new CompileRequestController(
            null, new CompileStatusStore(new io.micrometer.core.instrument.simple.SimpleMeterRegistry()),
            "/tmp/test-input", "/tmp/test-output", "requests", null, null, null, 20, 128 * 1024);

    @Test
    void rejectsEmptySourceBeforeQueueing() throws Exception {
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> controller.submit(new CompileSubmission("  ", CompilerEngine.PDFLATEX), null));
        assertEquals(400, error.getStatusCode().value());
    }

    @Test
    void rejectsSourceLargerThanTheConfiguredLimit() throws Exception {
        String largeSource = "x".repeat(128 * 1024 + 1);
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> controller.submit(new CompileSubmission(largeSource, CompilerEngine.PDFLATEX), null));
        assertEquals(413, error.getStatusCode().value());
    }
}
