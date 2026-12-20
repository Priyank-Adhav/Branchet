package dev.resumegit.workspace.ai;

public record AiProposal(String provider, String model, String sourceVariant, String sourceHead,
                         String content, String diff) {
}
