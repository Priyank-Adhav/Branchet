package dev.resumegit.workspace.ai;

import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Locale;

@RestController
@Profile("api")
@RequestMapping("/api/ai/models")
public class AiModelController {
    private final AiTextGenerator generator;

    public AiModelController(AiTextGenerator generator) {
        this.generator = generator;
    }

    @PostMapping
    public AiModelCatalog list(@RequestBody AiModelRequest request) {
        if (request == null || request.provider() == null || request.provider().isBlank())
            throw new IllegalArgumentException("Choose an AI provider.");
        if (request.apiKey() == null || request.apiKey().isBlank() || request.apiKey().length() > AiProposalService.MAX_API_KEY_CHARS)
            throw new IllegalArgumentException("Enter a valid API key to load models.");
        AiProvider provider;
        try {
            provider = AiProvider.valueOf(request.provider().trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Choose a supported AI provider.");
        }
        return generator.listModels(provider, request.apiKey());
    }
}
