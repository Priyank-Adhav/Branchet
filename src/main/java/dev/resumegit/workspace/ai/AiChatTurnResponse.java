package dev.resumegit.workspace.ai;

import java.util.List;

public record AiChatTurnResponse(List<AiChatMessage> messages, List<AiPendingVariantAction> pendingActions,
                                 List<String> toolActivity) {
}
