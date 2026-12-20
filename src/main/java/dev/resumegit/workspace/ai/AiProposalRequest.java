package dev.resumegit.workspace.ai;

public record AiProposalRequest(
        String provider,
        String model,
        String apiKey,
        String sourceVariant,
        String expectedHead,
        String source,
        String jobDescription) {
    @Override
    public String toString() {
        return "AiProposalRequest[provider=" + provider + ", model=" + model + ", apiKey=[REDACTED], sourceVariant="
                + sourceVariant + ", expectedHead=" + expectedHead + ", source=[REDACTED], jobDescription=[REDACTED]]";
    }
}
