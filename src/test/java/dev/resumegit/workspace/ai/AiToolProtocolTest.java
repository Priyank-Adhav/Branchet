package dev.resumegit.workspace.ai;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class AiToolProtocolTest {
    private final AiToolProtocol protocol = new AiToolProtocol();

    @Test
    void parsesOnlyStringArgumentsFromAValidToolCall() {
        AiToolProtocol.ToolRequest request = protocol.parse("""
                {"type":"tool_call","tool":"list_history","arguments":{"variant":"main","ignore":true}}
                """);

        assertEquals("list_history", request.tool());
        assertEquals("main", request.arguments().get("variant"));
        assertEquals(1, request.arguments().size());
    }

    @Test
    void parsesFinalEnvelope() {
        AiToolProtocol.ToolRequest request = protocol.parse("{\"type\":\"final\",\"message\":\"Done\"}");

        assertEquals("final", request.type());
        assertEquals("Done", request.arguments().get("message"));
    }

    @Test
    void treatsOrdinaryTextOrMalformedCallsAsFinalProviderText() {
        assertNull(protocol.parse("Here is my answer."));
        assertNull(protocol.parse("{\"type\":\"tool_call\",\"tool\":\"drop_database\",\"arguments\":[]}"));
    }
}
