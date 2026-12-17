package dev.resumegit.workspace.compile;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SandboxContainerPolicyTest {

    @Test
    void compilerContainerHasRequiredIsolationSettings() {
        List<String> args = SandboxContainerPolicy.createArguments(
                "resume-compile-test", "runsc", "resume-texlive-sandbox:local");

        assertContainsPair(args, "--runtime", "runsc");
        assertContainsPair(args, "--network", "none");
        assertContainsPair(args, "--read-only", null);
        assertContainsPair(args, "--user", "10001:10001");
        assertContainsPair(args, "--cap-drop", "ALL");
        assertContainsPair(args, "--security-opt", "no-new-privileges=true");
        assertContainsPair(args, "--pids-limit", "64");
        assertContainsPair(args, "--memory", "512m");
        assertContainsPair(args, "--memory-swap", "512m");
        assertContainsPair(args, "--cpus", "1");
        assertContainsPair(args, "--ulimit", "core=0");
        assertContainsPair(args, "--shm-size", "8m");
        assertContainsPair(args, "--log-driver", "none");
        assertTrue(args.stream().anyMatch(arg -> arg.startsWith("/work:rw,") && arg.contains("size=32m")));
        assertTrue(args.stream().noneMatch(arg -> arg.startsWith("--mount") || arg.startsWith("-v")),
                "No host directory may be mounted into the compiler container");
    }

    @Test
    void sourceIsStreamedIntoTheWritableJobTmpfs() {
        List<String> args = SandboxContainerPolicy.sourceInputArguments("resume-compile-test");

        assertTrue(args.contains("-i"), "docker exec must accept stdin for source streaming");
        assertTrue(args.get(args.size() - 1).equals("cat > /work/main.tex"));
        assertTrue(args.stream().noneMatch(arg -> arg.equals("cp")),
                "docker cp cannot write through a read-only container rootfs");
    }

    @Test
    void generatedPdfIsStreamedOutOfTheJobTmpfs() {
        List<String> args = SandboxContainerPolicy.pdfOutputArguments("resume-compile-test");

        assertEquals(List.of("docker", "exec", "resume-compile-test", "/bin/cat", "/work/resume.pdf"), args);
    }

    private static void assertContainsPair(List<String> args, String option, String expectedValue) {
        int index = args.indexOf(option);
        assertTrue(index >= 0, "Missing Docker option " + option);
        if (expectedValue != null) {
            assertTrue(index + 1 < args.size(), "Missing value for Docker option " + option);
            assertTrue(expectedValue.equals(args.get(index + 1)),
                    "Unexpected value for Docker option " + option + ": " + args.get(index + 1));
        }
    }
}
