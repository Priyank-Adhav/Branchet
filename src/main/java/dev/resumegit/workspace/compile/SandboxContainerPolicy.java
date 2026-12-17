package dev.resumegit.workspace.compile;

import java.util.ArrayList;
import java.util.List;

/** Centralizes the security settings used for every one-job TeX container. */
public final class SandboxContainerPolicy {

    private SandboxContainerPolicy() {
    }

    public static List<String> createArguments(String name, String runtime, String image) {
        List<String> args = new ArrayList<>(List.of(
                "create",
                "--name", name,
                "--runtime", runtime,
                "--network", "none",
                "--read-only",
                "--user", "10001:10001",
                "--cap-drop", "ALL",
                "--security-opt", "no-new-privileges=true",
                "--pids-limit", "64",
                "--memory", "512m",
                "--memory-swap", "512m",
                "--cpus", "1",
                "--ulimit", "core=0",
                "--shm-size", "8m",
                "--log-driver", "none",
                "--tmpfs", "/work:rw,nosuid,nodev,noexec,size=32m,uid=10001,gid=10001",
                "--tmpfs", "/tmp:rw,nosuid,nodev,noexec,size=16m,uid=10001,gid=10001",
                "--workdir", "/work",
                "--env", "HOME=/tmp",
                "--env", "TEXMFOUTPUT=/work",
                "--env", "TEXMFVAR=/tmp/texmf-var",
                "--env", "shell_escape=f",
                "--env", "openout_any=p",
                "--entrypoint", "/bin/sh",
                image,
                "-c", "exec sleep 3600"));
        return List.copyOf(args);
    }

    public static List<String> sourceInputArguments(String name) {
        return List.of("docker", "exec", "-i", name, "/bin/sh", "-c", "cat > /work/main.tex");
    }

    public static List<String> pdfOutputArguments(String name) {
        return List.of("docker", "exec", name, "/bin/cat", "/work/resume.pdf");
    }
}
