package dev.resumegit.workspace.versioning;

public class VersionConflictException extends VersionStoreException {
    public VersionConflictException(String message) {
        super(message);
    }
}
