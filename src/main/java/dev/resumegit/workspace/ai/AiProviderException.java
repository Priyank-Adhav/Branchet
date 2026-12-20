package dev.resumegit.workspace.ai;

public class AiProviderException extends RuntimeException {
    private final boolean timeout;

    public AiProviderException(boolean timeout) {
        super(timeout ? "The AI provider took too long to respond. Try again or choose another model."
                : "The AI provider could not complete this request. Check the provider, model, and API key, then try again.");
        this.timeout = timeout;
    }

    public boolean timeout() { return timeout; }
}
