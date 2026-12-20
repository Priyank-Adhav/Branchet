package dev.resumegit.workspace.ai;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class AiProviderClientTest {
    @Test
    void sendsOpenAiCompatibleRequestWithEphemeralBearerKey() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andExpect(header("Authorization", "Bearer key-not-for-logs"))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("resume source")))
                .andRespond(withSuccess("{\"choices\":[{\"message\":{\"content\":\"\\\\documentclass{article}\"}}]}", MediaType.APPLICATION_JSON));

        String output = new AiProviderClient(builder.build()).generate(AiProvider.OPENAI, "model-id", "key-not-for-logs", "system", "resume source");

        assertEquals("\\documentclass{article}", output);
        server.verify();
    }

    @Test
    void usesGeminiHeaderInsteadOfPuttingTheKeyInTheRequestUrl() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-model:generateContent"))
                .andExpect(header("x-goog-api-key", "gemini-secret"))
                .andRespond(withSuccess("{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"\\\\documentclass{article}\"}]}}]}", MediaType.APPLICATION_JSON));

        String output = new AiProviderClient(builder.build()).generate(AiProvider.GEMINI, "gemini-model", "gemini-secret", "system", "resume");

        assertEquals("\\documentclass{article}", output);
        server.verify();
    }

    @Test
    void sanitizesProviderErrorsSoResponseBodiesAndKeysAreNotReturned() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://api.anthropic.com/v1/messages"))
                .andExpect(header("x-api-key", "anthropic-secret"))
                .andExpect(header("anthropic-version", "2023-06-01"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED).body("provider echoed anthropic-secret"));

        AiProviderException failure = assertThrows(AiProviderException.class,
                () -> new AiProviderClient(builder.build()).generate(AiProvider.ANTHROPIC, "claude-model", "anthropic-secret", "system", "resume"));

        assertFalse(failure.getMessage().contains("anthropic-secret"));
        assertFalse(failure.getMessage().contains("provider echoed"));
        server.verify();
    }

    @Test
    void listsOnlyActiveTextGenerationModelsFromGroq() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://api.groq.com/openai/v1/models"))
                .andExpect(header("Authorization", "Bearer groq-secret"))
                .andRespond(withSuccess("""
                        {"data":[
                          {"id":"llama-chat","active":true,"context_window":8192},
                          {"id":"old-chat","active":false},
                          {"id":"embed-model","active":true}
                        ]}
                        """, MediaType.APPLICATION_JSON));

        AiModelCatalog catalog = new AiProviderClient(builder.build()).listModels(AiProvider.GROQ, "groq-secret");

        assertTrue(catalog.available());
        assertEquals(1, catalog.models().size());
        assertEquals("llama-chat", catalog.models().getFirst().id());
        server.verify();
    }

    @Test
    void listsGeminiModelsThatSupportGenerateContentAndNormalizesIds() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000"))
                .andExpect(header("x-goog-api-key", "gemini-secret"))
                .andRespond(withSuccess("""
                        {"models":[
                          {"name":"models/gemini-flash","displayName":"Gemini Flash","supportedGenerationMethods":["generateContent"]},
                          {"name":"models/gemini-embed","supportedGenerationMethods":["embedContent"]}
                        ]}
                        """, MediaType.APPLICATION_JSON));

        AiModelCatalog catalog = new AiProviderClient(builder.build()).listModels(AiProvider.GEMINI, "gemini-secret");

        assertEquals("gemini-flash", catalog.models().getFirst().id());
        assertEquals("Gemini Flash", catalog.models().getFirst().displayName());
        assertEquals(1, catalog.models().size());
        server.verify();
    }

    @Test
    void signalsManualModelEntryWhenProviderHasNoCatalogEndpoint() {
        AiModelCatalog catalog = new AiProviderClient(RestClient.builder().build()).listModels(AiProvider.CEREBRAS, "key");

        assertFalse(catalog.available());
        assertTrue(catalog.models().isEmpty());
    }

    @Test
    void sendsPreviousConversationTurnsUsingOpenAiChatRoles() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andExpect(header("Authorization", "Bearer temporary-key"))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("\"role\":\"assistant\"")))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("earlier assistant reply")))
                .andRespond(withSuccess("{\"choices\":[{\"message\":{\"content\":\"Helpful reply\"}}]}", MediaType.APPLICATION_JSON));

        String output = new AiProviderClient(builder.build()).chat(AiProvider.OPENAI, "chat-model", "temporary-key", "system rules",
                java.util.List.of(new AiPromptMessage("user", "earlier question"),
                        new AiPromptMessage("assistant", "earlier assistant reply"),
                        new AiPromptMessage("user", "current question")));

        assertEquals("Helpful reply", output);
        server.verify();
    }

    @Test
    void translatesAssistantTurnsToGeminiModelRole() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-model:generateContent"))
                .andExpect(header("x-goog-api-key", "gemini-key"))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("\"role\":\"model\"")))
                .andRespond(withSuccess("{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Reply\"}]}}]}", MediaType.APPLICATION_JSON));

        String output = new AiProviderClient(builder.build()).chat(AiProvider.GEMINI, "gemini-model", "gemini-key", "system rules",
                java.util.List.of(new AiPromptMessage("user", "question"), new AiPromptMessage("assistant", "answer")));

        assertEquals("Reply", output);
        server.verify();
    }
}
