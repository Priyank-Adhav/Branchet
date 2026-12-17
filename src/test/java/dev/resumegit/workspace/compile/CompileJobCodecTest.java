package dev.resumegit.workspace.compile;

import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CompileJobCodecTest {

    @Test
    void requestContainsOnlyJobMetadata() {
        UUID id = UUID.randomUUID();

        String encoded = CompileJobCodec.request(id, CompilerEngine.XELATEX);

        assertEquals(id + "\nXELATEX", encoded);
        assertEquals(new CompileJobCodec.Request(id, CompilerEngine.XELATEX),
                CompileJobCodec.parseRequest(encoded));
    }

    @Test
    void resultMessageRoundTrips() {
        UUID id = UUID.randomUUID();
        var expected = new CompileJobCodec.Result(id, CompileState.FAILED, "Compilation failed.\nCheck syntax.");

        assertEquals(expected, CompileJobCodec.parseResult(
                CompileJobCodec.result(id, expected.state(), expected.message())));
    }
}
