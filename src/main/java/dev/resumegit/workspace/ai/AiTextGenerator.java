package dev.resumegit.workspace.ai;

public interface AiTextGenerator {
    String generate(AiProvider provider, String model, String apiKey, String systemPrompt, String userPrompt);

    AiModelCatalog listModels(AiProvider provider, String apiKey);
}
