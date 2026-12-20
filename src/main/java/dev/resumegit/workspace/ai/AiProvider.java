package dev.resumegit.workspace.ai;

import java.net.URI;

public enum AiProvider {
    OPENAI("OpenAI", "https://api.openai.com/v1/chat/completions", Protocol.OPENAI_COMPATIBLE),
    GEMINI("Gemini", "https://generativelanguage.googleapis.com/v1beta/models", Protocol.GEMINI),
    ANTHROPIC("Anthropic", "https://api.anthropic.com/v1/messages", Protocol.ANTHROPIC),
    OPENROUTER("OpenRouter", "https://openrouter.ai/api/v1/chat/completions", Protocol.OPENAI_COMPATIBLE),
    GROQ("Groq", "https://api.groq.com/openai/v1/chat/completions", Protocol.OPENAI_COMPATIBLE),
    DEEPSEEK("DeepSeek", "https://api.deepseek.com/chat/completions", Protocol.OPENAI_COMPATIBLE),
    MISTRAL("Mistral", "https://api.mistral.ai/openai/v1/chat/completions", Protocol.OPENAI_COMPATIBLE),
    TOGETHER("Together AI", "https://api.together.ai/v1/chat/completions", Protocol.OPENAI_COMPATIBLE),
    FIREWORKS("Fireworks AI", "https://api.fireworks.ai/inference/v1/chat/completions", Protocol.OPENAI_COMPATIBLE),
    CEREBRAS("Cerebras", "https://api.cerebras.ai/v1/chat/completions", Protocol.OPENAI_COMPATIBLE),
    XAI("xAI", "https://api.x.ai/v1/chat/completions", Protocol.OPENAI_COMPATIBLE);

    private final String label;
    private final URI endpoint;
    private final Protocol protocol;

    AiProvider(String label, String endpoint, Protocol protocol) {
        this.label = label;
        this.endpoint = URI.create(endpoint);
        this.protocol = protocol;
    }

    public String label() { return label; }
    URI endpoint() { return endpoint; }
    Protocol protocol() { return protocol; }

    enum Protocol { OPENAI_COMPATIBLE, ANTHROPIC, GEMINI }
}
