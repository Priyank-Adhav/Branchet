package dev.resumegit.workspace.compile;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.AtomicMoveNotSupportedException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class SandboxCompiler {

    private static final long MAX_PDF_BYTES = 20L * 1024 * 1024;
    private static final Duration COMMAND_TIMEOUT = Duration.ofSeconds(15);
    private static final Duration COMPILE_TIMEOUT = Duration.ofSeconds(12);
    private static final Pattern SOURCE_LINE = Pattern.compile("main\\.tex:(\\d+):");

    private final String runtime;
    private final String image;
    private final Path outputDirectory;

    public SandboxCompiler(
            @Value("${resume.compile.runtime:runsc}") String runtime,
            @Value("${resume.compile.image:resume-texlive-sandbox:local}") String image,
            @Value("${resume.compile.output-directory:/compile-data/output}") String outputDirectory) {
        this.runtime = runtime;
        this.image = image;
        this.outputDirectory = Path.of(outputDirectory);
    }

    public Outcome compile(UUID jobId, CompilerEngine engine, Path sourceFile) {
        String name = "resume-compile-" + jobId;
        Path temporaryPdf = null;
        Path temporaryDirectory = null;
        try {
            if (!Files.isRegularFile(sourceFile) || Files.size(sourceFile) > 128 * 1024) {
                return Outcome.failed("The LaTeX source is missing or exceeds the size limit.");
            }
            Files.createDirectories(outputDirectory);
            temporaryDirectory = Files.createTempDirectory(outputDirectory, jobId.toString());
            temporaryPdf = temporaryDirectory.resolve("resume.pdf");

            List<String> createArgs = new ArrayList<>(List.of("docker"));
            createArgs.addAll(SandboxContainerPolicy.createArguments(name, runtime, image));
            CommandResult createResult = runCapturingError(createArgs, COMMAND_TIMEOUT);
            if (!createResult.succeeded()) {
                String detail = sanitizeRuntimeError(createResult.error());
                return Outcome.failed(detail.isBlank()
                        ? "The compile sandbox could not be started. Check that Docker, runsc, and the TeX image are available."
                        : "The compile sandbox could not be started: " + detail);
            }
            if (!run(List.of("docker", "start", name), COMMAND_TIMEOUT)
                    || !runWithInput(SandboxContainerPolicy.sourceInputArguments(name), sourceFile, COMMAND_TIMEOUT)) {
                return Outcome.failed("The compile sandbox could not be prepared.");
            }

            Path ignoredOutput = Path.of("/dev/null");
            String executable = "/usr/bin/" + engine.executable();
            List<String> compileCommand = List.of(
                    "docker", "exec", name, executable,
                    "-no-shell-escape", "-halt-on-error", "-interaction=nonstopmode",
                    "-file-line-error", "-jobname=resume", "main.tex");
            Process process = start(compileCommand, ignoredOutput);
            if (!process.waitFor(COMPILE_TIMEOUT.toMillis(), TimeUnit.MILLISECONDS)) {
                process.destroyForcibly();
                run(List.of("docker", "kill", name), COMMAND_TIMEOUT);
                return Outcome.timedOut("Compilation took too long and was stopped.");
            }
            if (process.exitValue() != 0) {
                String line = readFailureLine(name, temporaryDirectory);
                String message = line == null
                        ? "The LaTeX document could not be compiled. Check its syntax and supported packages."
                        : "Compilation failed near line " + line + ". Check the LaTeX syntax and supported packages.";
                return Outcome.failed(message);
            }

            if (!runWithOutput(SandboxContainerPolicy.pdfOutputArguments(name), temporaryPdf, COMMAND_TIMEOUT)) {
                return Outcome.failed("Compilation did not produce a PDF.");
            }
            long pdfSize = Files.size(temporaryPdf);
            if (pdfSize < 5 || pdfSize > MAX_PDF_BYTES || !startsWithPdfHeader(temporaryPdf)) {
                return Outcome.failed("The generated PDF is invalid or exceeds the output limit.");
            }

            Path finalPdf = outputDirectory.resolve(jobId + ".pdf");
            try {
                Files.move(temporaryPdf, finalPdf, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (AtomicMoveNotSupportedException ignored) {
                Files.move(temporaryPdf, finalPdf, StandardCopyOption.REPLACE_EXISTING);
            }
            temporaryPdf = null;
            return Outcome.succeeded("PDF is ready.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Outcome.failed("Compilation was interrupted.");
        } catch (IOException | RuntimeException e) {
            return Outcome.failed("The compile sandbox could not complete this job.");
        } finally {
            if (temporaryPdf != null) {
                try {
                    Files.deleteIfExists(temporaryPdf);
                } catch (IOException ignored) {
                    // The temp file contains only generated output and is not logged.
                }
            }
            if (temporaryDirectory != null) {
                try {
                    Files.deleteIfExists(temporaryDirectory);
                } catch (IOException ignored) {
                    // The temporary directory contains only generated output.
                }
            }
            try {
                run(List.of("docker", "rm", "--force", name), COMMAND_TIMEOUT);
            } catch (IOException ignored) {
                // The job result is already determined; do not log runtime details.
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
    }

    private static boolean startsWithPdfHeader(Path path) throws IOException {
        try (var input = Files.newInputStream(path)) {
            return new String(input.readNBytes(5), java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-");
        }
    }

    private static String readFailureLine(String containerName, Path temporaryDirectory) {
        Path logFile = temporaryDirectory.resolve("resume.log");
        try {
            if (!run(List.of("docker", "cp", containerName + ":/work/resume.log", logFile.toString()), COMMAND_TIMEOUT)
                    || !Files.isRegularFile(logFile) || Files.size(logFile) > 256 * 1024) {
                return null;
            }
            Matcher matcher = SOURCE_LINE.matcher(Files.readString(logFile));
            return matcher.find() ? matcher.group(1) : null;
        } catch (IOException | InterruptedException ignored) {
            if (ignored instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            return null;
        }
    }

    private static boolean run(List<String> command, Duration timeout) throws IOException, InterruptedException {
        Process process = start(command, Path.of("/dev/null"));
        if (!process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS)) {
            process.destroyForcibly();
            return false;
        }
        return process.exitValue() == 0;
    }

    private static CommandResult runCapturingError(List<String> command, Duration timeout)
            throws IOException, InterruptedException {
        Path errorFile = Files.createTempFile("compile-runtime-", ".stderr");
        try {
            ProcessBuilder builder = new ProcessBuilder(command);
            builder.redirectOutput(Path.of("/dev/null").toFile());
            builder.redirectError(errorFile.toFile());
            Process process = builder.start();
            if (!process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS)) {
                process.destroyForcibly();
                return new CommandResult(false, "Docker command timed out.");
            }
            String error = Files.size(errorFile) > 0
                    ? Files.readString(errorFile, java.nio.charset.StandardCharsets.UTF_8).substring(0,
                            (int) Math.min(Files.size(errorFile), 2048))
                    : "";
            return new CommandResult(process.exitValue() == 0, error);
        } finally {
            Files.deleteIfExists(errorFile);
        }
    }

    private static String sanitizeRuntimeError(String error) {
        if (error == null) return "";
        return error.replaceAll("[\\r\\n\\t]+", " ").replaceAll("\\s{2,}", " ").trim();
    }

    private record CommandResult(boolean succeeded, String error) { }

    private static boolean runWithInput(List<String> command, Path inputFile, Duration timeout)
            throws IOException, InterruptedException {
        ProcessBuilder builder = new ProcessBuilder(command);
        builder.redirectInput(inputFile.toFile());
        builder.redirectOutput(Path.of("/dev/null").toFile());
        builder.redirectError(Path.of("/dev/null").toFile());
        Process process = builder.start();
        if (!process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS)) {
            process.destroyForcibly();
            return false;
        }
        return process.exitValue() == 0;
    }

    private static boolean runWithOutput(List<String> command, Path outputFile, Duration timeout)
            throws IOException, InterruptedException {
        ProcessBuilder builder = new ProcessBuilder(command);
        builder.redirectOutput(outputFile.toFile());
        builder.redirectError(Path.of("/dev/null").toFile());
        Process process = builder.start();
        if (!process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS)) {
            process.destroyForcibly();
            return false;
        }
        return process.exitValue() == 0;
    }

    private static Process start(List<String> command, Path ignoredOutput) throws IOException {
        ProcessBuilder builder = new ProcessBuilder(command);
        builder.redirectOutput(ignoredOutput.toFile());
        builder.redirectError(ignoredOutput.toFile());
        return builder.start();
    }

    public record Outcome(CompileState state, String message) {
        static Outcome succeeded(String message) {
            return new Outcome(CompileState.SUCCEEDED, message);
        }

        static Outcome failed(String message) {
            return new Outcome(CompileState.FAILED, message);
        }

        static Outcome timedOut(String message) {
            return new Outcome(CompileState.TIMED_OUT, message);
        }
    }
}
