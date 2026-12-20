package dev.resumegit.workspace.ai;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestClientException;

import java.util.List;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;

public class AiProviderClient implements AiTextGenerator {
    private static final String ANTHROPIC_VERSION = "2023-06-01";
    private final RestClient client;

    public AiProviderClient(RestClient client) {
        this.client = client;
    }

    @Override
    public String generate(AiProvider provider, String model, String apiKey, String systemPrompt, String userPrompt) {
        try {
            Map<?, ?> response = client.post()
                    .uri(uri(provider, model))
                    .headers(headers -> setAuthentication(headers, provider, apiKey))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(requestBody(provider, model, systemPrompt, userPrompt))
                    .retrieve()
                    .body(Map.class);
            String text = extractText(provider, response);
            if (text == null || text.isBlank()) throw new AiProviderException(false);
            return text;
        } catch (AiProviderException exception) {
            throw exception;
        } catch (RestClientResponseException exception) {
            // Provider error bodies can contain request details. Never include them in app errors or logs.
            throw new AiProviderException(false);
        } catch (ResourceAccessException exception) {
            throw new AiProviderException(hasTimeoutCause(exception));
        } catch (RestClientException exception) {
            throw new AiProviderException(false);
        }
    }

    @Override
    public AiModelCatalog listModels(AiProvider provider, String apiKey) {
        if (provider.modelsEndpoint() == null) return new AiModelCatalog(provider.name(), false, List.of());
        try {
            Object response = client.get()
                    .uri(provider.modelsEndpoint())
                    .headers(headers -> setAuthentication(headers, provider, apiKey))
                    .retrieve()
                    .body(Object.class);
            return new AiModelCatalog(provider.name(), true, extractModels(provider, response));
        } catch (AiProviderException exception) {
            throw exception;
        } catch (RestClientResponseException exception) {
            throw new AiProviderException(false);
        } catch (ResourceAccessException exception) {
            throw new AiProviderException(hasTimeoutCause(exception));
        } catch (RestClientException exception) {
            throw new AiProviderException(false);
        }
    }

    private static boolean hasTimeoutCause(Throwable exception) {
        Throwable current = exception;
        while (current != null) {
            if (current instanceof java.net.SocketTimeoutException || current instanceof java.net.http.HttpTimeoutException) return true;
            current = current.getCause();
        }
        return false;
    }

    private static java.net.URI uri(AiProvider provider, String model) {
        if (provider.protocol() != AiProvider.Protocol.GEMINI) return provider.endpoint();
        String encodedModel = java.net.URLEncoder.encode(model, java.nio.charset.StandardCharsets.UTF_8).replace("+", "%20");
        return java.net.URI.create(provider.endpoint() + "/" + encodedModel + ":generateContent");
    }

    private static void setAuthentication(HttpHeaders headers, AiProvider provider, String apiKey) {
        switch (provider.protocol()) {
            case OPENAI_COMPATIBLE -> headers.setBearerAuth(apiKey);
            case ANTHROPIC -> {
                headers.set("x-api-key", apiKey);
                headers.set("anthropic-version", ANTHROPIC_VERSION);
            }
            case GEMINI -> headers.set("x-goog-api-key", apiKey);
        }
    }

    private static Map<String, Object> requestBody(AiProvider provider, String model,
                                                    String systemPrompt, String userPrompt) {
        if (provider.protocol() == AiProvider.Protocol.ANTHROPIC) {
            return Map.of("model", model, "max_tokens", 6000, "system", systemPrompt,
                    "messages", List.of(Map.of("role", "user", "content", userPrompt)));
        }
        if (provider.protocol() == AiProvider.Protocol.GEMINI) {
            return Map.of("systemInstruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
                    "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))),
                    "generationConfig", Map.of("maxOutputTokens", 6000));
        }
        return Map.of("model", model, "max_tokens", 6000,
                "messages", List.of(Map.of("role", "system", "content", systemPrompt),
                        Map.of("role", "user", "content", userPrompt)));
    }

    private static String extractText(AiProvider provider, Map<?, ?> response) {
        if (response == null) return null;
        if (provider.protocol() == AiProvider.Protocol.ANTHROPIC) {
            return firstText(response.get("content"));
        }
        if (provider.protocol() == AiProvider.Protocol.GEMINI) {
            Object candidates = response.get("candidates");
            if (!(candidates instanceof List<?> list) || list.isEmpty() || !(list.get(0) instanceof Map<?, ?> candidate)) return null;
            Object content = candidate.get("content");
            return content instanceof Map<?, ?> map ? firstText(map.get("parts")) : null;
        }
        Object choices = response.get("choices");
        if (!(choices instanceof List<?> list) || list.isEmpty() || !(list.get(0) instanceof Map<?, ?> choice)) return null;
        Object message = choice.get("message");
        if (!(message instanceof Map<?, ?> map)) return null;
        Object content = map.get("content");
        if (content instanceof String text) return text;
        return firstText(content);
    }

    private static List<AiModelOption> extractModels(AiProvider provider, Object response) {
        Object rows = response instanceof Map<?, ?> map ? firstPresent(map.get("data"), map.get("models")) : response;
        if (!(rows instanceof List<?> list)) return List.of();
        Map<String, AiModelOption> unique = new LinkedHashMap<>();
        for (Object row : list) {
            if (!(row instanceof Map<?, ?> model) || !supportsTextGeneration(provider, model)) continue;
            String id = firstString(model, "id", "name");
            if (id == null || id.isBlank() || clearlyNonTextModel(id)) continue;
            if (provider == AiProvider.GEMINI && id.startsWith("models/")) id = id.substring("models/".length());
            String displayName = firstString(model, "displayName", "display_name", "name");
            if (displayName == null || displayName.isBlank() || displayName.equals(id)) displayName = id;
            unique.putIfAbsent(id, new AiModelOption(id, displayName));
            if (unique.size() >= 500) break;
        }
        return List.copyOf(new ArrayList<>(unique.values()));
    }

    private static boolean supportsTextGeneration(AiProvider provider, Map<?, ?> model) {
        Object lifecycle = model.get("lifecycle");
        if (lifecycle instanceof String status && !status.equalsIgnoreCase("active")) return false;
        if (Boolean.FALSE.equals(model.get("active")) || Boolean.FALSE.equals(model.get("enabled"))) return false;
        Object methods = model.get("supportedGenerationMethods");
        if (methods instanceof List<?> list && !list.contains("generateContent")) return false;
        Object capabilities = model.get("capabilities");
        if (capabilities instanceof Map<?, ?> map && Boolean.FALSE.equals(map.get("completion_chat"))) return false;
        if (provider == AiProvider.MISTRAL && capabilities instanceof Map<?, ?> map
                && Boolean.TRUE.equals(map.get("completion_chat"))) return true;
        Object outputModalities = model.get("output_modalities");
        if (outputModalities == null && model.get("architecture") instanceof Map<?, ?> architecture)
            outputModalities = architecture.get("output_modalities");
        return !(outputModalities instanceof List<?> list) || list.contains("text");
    }

    private static boolean clearlyNonTextModel(String id) {
        String normalized = id.toLowerCase(java.util.Locale.ROOT);
        return normalized.contains("embedding") || normalized.contains("embed-")
                || normalized.contains("whisper") || normalized.contains("transcrib")
                || normalized.contains("moderation") || normalized.contains("dall-e")
                || normalized.contains("gpt-image") || normalized.contains("-tts")
                || normalized.contains("speech-") || normalized.contains("realtime")
                || normalized.contains("video-");
    }

    private static Object firstPresent(Object first, Object second) {
        return first != null ? first : second;
    }

    private static String firstString(Map<?, ?> map, String... fields) {
        for (String field : fields) if (map.get(field) instanceof String value && !value.isBlank()) return value;
        return null;
    }

    private static String firstText(Object value) {
        if (!(value instanceof List<?> list)) return null;
        StringBuilder text = new StringBuilder();
        for (Object item : list) {
            if (item instanceof Map<?, ?> map && map.get("text") instanceof String part) text.append(part);
        }
        return text.toString();
    }
}
