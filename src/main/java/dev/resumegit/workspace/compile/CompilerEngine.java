package dev.resumegit.workspace.compile;

public enum CompilerEngine {
    PDFLATEX("pdflatex"),
    XELATEX("xelatex");

    private final String executable;

    CompilerEngine(String executable) {
        this.executable = executable;
    }

    public String executable() {
        return executable;
    }
}
