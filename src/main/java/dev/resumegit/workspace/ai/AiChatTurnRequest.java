package dev.resumegit.workspace.ai;

import java.util.List;
import java.util.UUID;

public record AiChatTurnRequest(String provider, String model, String apiKey, String message,
                                boolean includeResume, String resumeContent, List<UUID> careerEntryIds,
                                UUID projectId) {
    @Override
    public String toString() {
        return "AiChatTurnRequest[provider=" + provider + ", model=" + model + ", apiKey=[REDACTED], message=[REDACTED], resumeContent=[REDACTED], careerEntryIds=" + careerEntryIds + "]";
    }
}
