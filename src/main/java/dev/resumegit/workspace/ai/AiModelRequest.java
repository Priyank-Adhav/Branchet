package dev.resumegit.workspace.ai;

public record AiModelRequest(String provider, String apiKey) {
    @Override
    public String toString() {
        return "AiModelRequest[provider=" + provider + ", apiKey=[REDACTED]]";
    }
}
