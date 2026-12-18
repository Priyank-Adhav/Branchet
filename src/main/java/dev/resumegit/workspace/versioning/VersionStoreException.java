package dev.resumegit.workspace.versioning;

public class VersionStoreException extends RuntimeException {
    public VersionStoreException(String message) {
        super(message);
    }

    public VersionStoreException(String message, Throwable cause) {
        super(message, cause);
    }
}
