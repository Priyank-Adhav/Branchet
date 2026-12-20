package dev.resumegit.workspace.career;

public class CareerEntryNotFoundException extends RuntimeException {
    public CareerEntryNotFoundException() {
        super("That library item was not found.");
    }
}
