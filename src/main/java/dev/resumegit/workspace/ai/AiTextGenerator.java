package dev.resumegit.workspace.ai;

import java.util.List;

public interface AiTextGenerator {
    String generate(AiProvider provider, String model, String apiKey, String systemPrompt, String userPrompt);

    String chat(AiProvider provider, String model, String apiKey, String systemPrompt, List<AiPromptMessage> messages);

    AiModelCatalog listModels(AiProvider provider, String apiKey);
}
