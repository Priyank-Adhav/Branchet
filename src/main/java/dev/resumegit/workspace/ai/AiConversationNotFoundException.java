package dev.resumegit.workspace.ai;

public class AiConversationNotFoundException extends RuntimeException {
    public AiConversationNotFoundException() {
        super("That chat was not found.");
    }
}
