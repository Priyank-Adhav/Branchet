package dev.resumegit.workspace.ai;

import java.net.URI;

public enum AiProvider {
    OPENAI("OpenAI", "https://api.openai.com/v1/chat/completions", "https://api.openai.com/v1/models", Protocol.OPENAI_COMPATIBLE),
    GEMINI("Gemini", "https://generativelanguage.googleapis.com/v1beta/models", "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", Protocol.GEMINI),
    ANTHROPIC("Anthropic", "https://api.anthropic.com/v1/messages", "https://api.anthropic.com/v1/models?limit=1000&lifecycle%5B%5D=active", Protocol.ANTHROPIC),
    OPENROUTER("OpenRouter", "https://openrouter.ai/api/v1/chat/completions", "https://openrouter.ai/api/v1/models", Protocol.OPENAI_COMPATIBLE),
    GROQ("Groq", "https://api.groq.com/openai/v1/chat/completions", "https://api.groq.com/openai/v1/models", Protocol.OPENAI_COMPATIBLE),
    DEEPSEEK("DeepSeek", "https://api.deepseek.com/chat/completions", "https://api.deepseek.com/models", Protocol.OPENAI_COMPATIBLE),
    MISTRAL("Mistral", "https://api.mistral.ai/openai/v1/chat/completions", "https://api.mistral.ai/v1/models", Protocol.OPENAI_COMPATIBLE),
    TOGETHER("Together AI", "https://api.together.ai/v1/chat/completions", "https://api.together.ai/v1/models", Protocol.OPENAI_COMPATIBLE),
    FIREWORKS("Fireworks AI", "https://api.fireworks.ai/inference/v1/chat/completions", "https://api.fireworks.ai/v1/accounts/fireworks/models", Protocol.OPENAI_COMPATIBLE),
    CEREBRAS("Cerebras", "https://api.cerebras.ai/v1/chat/completions", null, Protocol.OPENAI_COMPATIBLE),
    XAI("xAI", "https://api.x.ai/v1/chat/completions", "https://api.x.ai/v1/models", Protocol.OPENAI_COMPATIBLE);

    private final String label;
    private final URI endpoint;
    private final URI modelsEndpoint;
    private final Protocol protocol;

    AiProvider(String label, String endpoint, String modelsEndpoint, Protocol protocol) {
        this.label = label;
        this.endpoint = URI.create(endpoint);
        this.modelsEndpoint = modelsEndpoint == null ? null : URI.create(modelsEndpoint);
        this.protocol = protocol;
    }

    public String label() { return label; }
    URI endpoint() { return endpoint; }
    URI modelsEndpoint() { return modelsEndpoint; }
    Protocol protocol() { return protocol; }

    enum Protocol { OPENAI_COMPATIBLE, ANTHROPIC, GEMINI }
}
