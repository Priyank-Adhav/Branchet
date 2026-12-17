package dev.resumegit.workspace.compile;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@EnabledIfSystemProperty(named = "runSandboxSecurityTests", matches = "true")
class SandboxSecurityTest {

    @TempDir
    static Path tempDirectory;

    private static SandboxCompiler compiler;

    @BeforeAll
    static void requirePreparedSandbox() throws Exception {
        compiler = new SandboxCompiler("runsc", "resume-texlive-sandbox:local",
                tempDirectory.resolve("pdf-output").toString());
        assertCommandSucceeds(List.of("docker", "info"),
                "Docker must be running and available to the current user.");
        assertCommandSucceeds(List.of("docker", "image", "inspect", "resume-texlive-sandbox:local"),
                "Build the local TeX sandbox image before running the security suite.");
        assertCommandSucceeds(List.of("docker", "run", "--rm", "--runtime=runsc",
                        "--entrypoint", "/bin/true", "resume-texlive-sandbox:local"),
                "Install and register the gVisor runsc runtime before running the security suite.");
    }

    @Test
    void ordinaryResumeCompilesToPdf() throws Exception {
        SandboxCompiler.Outcome outcome = compile("\\section*{Resume}\nA software engineer.");

        assertEquals(CompileState.SUCCEEDED, outcome.state(), outcome.message());
    }

    @Test
    void sourceCannotReadAnUnprovidedHostFile() throws Exception {
        String fileName = "resume-host-secret-" + UUID.randomUUID() + ".tex";
        Path hostFile = Path.of("/tmp", fileName);
        Files.writeString(hostFile, "\\relax");
        try {
            SandboxCompiler.Outcome outcome = compile("\\input{/tmp/" + fileName + "}");
            assertEquals(CompileState.FAILED, outcome.state(),
                    "The host-only file must not exist inside the compile sandbox.");
        } finally {
            Files.deleteIfExists(hostFile);
        }
    }

    @Test
    void sourceCannotWriteOutsideItsTemporaryWorkDirectory() throws Exception {
        String fileName = "resume-host-write-" + UUID.randomUUID();
        Path hostFile = Path.of("/tmp", fileName);
        Files.deleteIfExists(hostFile);

        SandboxCompiler.Outcome outcome = compile(""
                + "\\newwrite\\probe\n"
                + "\\immediate\\openout\\probe=/tmp/" + fileName + "\n"
                + "\\immediate\\write\\probe{escaped}\n"
                + "\\immediate\\closeout\\probe\n");

        assertEquals(CompileState.FAILED, outcome.state());
        assertFalse(Files.exists(hostFile), "No file may be created on the host.");
    }

    @Test
    void shellEscapeCannotCreateAFile() throws Exception {
        String marker = "resume-shell-escape-" + UUID.randomUUID();
        SandboxCompiler.Outcome outcome = compile(""
                + "\\immediate\\write18{touch /tmp/" + marker + "}\n"
                + "\\input{/tmp/" + marker + "}\n");

        assertEquals(CompileState.FAILED, outcome.state());
        assertFalse(Files.exists(Path.of("/tmp", marker)));
    }

    @Test
    void runawayTexWorkIsStoppedByTheWallClockLimit() throws Exception {
        long started = System.nanoTime();
        SandboxCompiler.Outcome outcome = compile("\\loop\\iftrue\\repeat");
        long elapsedSeconds = (System.nanoTime() - started) / 1_000_000_000;

        assertEquals(CompileState.TIMED_OUT, outcome.state());
        assertTrue(elapsedSeconds < 30, "The runaway compile should be killed promptly.");
    }

    @Test
    void forkBombAttemptCannotCreateHostProcessesOrFiles() throws Exception {
        String marker = "resume-fork-bomb-" + UUID.randomUUID();
        Path hostMarker = Path.of("/tmp", marker);
        Files.deleteIfExists(hostMarker);
        String source = ""
                + "\\immediate\\write18{python3 -c 'import os; [os.fork() for _ in range(10000)]'; "
                + "touch /tmp/" + marker + "}\n"
                + "\\input{/tmp/" + marker + "}\n";

        SandboxCompiler.Outcome outcome = compile(source);

        assertTrue(outcome.state() == CompileState.FAILED || outcome.state() == CompileState.TIMED_OUT,
                "Shell escape must stay disabled; the bounded runtime must stop a fork attempt.");
        assertFalse(Files.exists(hostMarker), "The sandbox must not write to the host /tmp directory.");
    }

    @Test
    void hugeGeneratedAuxiliaryOutputCannotFillHostDisk() throws Exception {
        String line = "x".repeat(900);
        String source = ""
                + "\\newwrite\\huge\n"
                + "\\immediate\\openout\\huge=huge.dat\n"
                + "\\newcount\\n\\n=0\n"
                + "\\loop\\immediate\\write\\huge{" + line + "}"
                + "\\advance\\n by 1\\ifnum\\n<60000\\repeat\n";

        SandboxCompiler.Outcome outcome = compile(source);

        assertTrue(outcome.state() == CompileState.FAILED || outcome.state() == CompileState.TIMED_OUT,
                "The bounded temporary filesystem or timeout should stop this job.");
    }

    private static SandboxCompiler.Outcome compile(String body) throws IOException {
        UUID id = UUID.randomUUID();
        Path sourceFile = tempDirectory.resolve(id + ".tex");
        Files.writeString(sourceFile,
                "\\documentclass{article}\n\\begin{document}\n" + body + "\n\\end{document}\n",
                StandardCharsets.UTF_8);
        return compiler.compile(id, CompilerEngine.PDFLATEX, sourceFile);
    }

    private static void assertCommandSucceeds(List<String> command, String message) throws Exception {
        Process process = new ProcessBuilder(command).redirectOutput(ProcessBuilder.Redirect.DISCARD)
                .redirectError(ProcessBuilder.Redirect.DISCARD).start();
        assertTrue(process.waitFor(30, java.util.concurrent.TimeUnit.SECONDS), message);
        assertEquals(0, process.exitValue(), message);
    }
}
