package dev.resumegit.workspace.analysis;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ResumeAnalysisServiceTest {
    private final ResumeAnalysisService service = new ResumeAnalysisService();

    @Test
    void readinessFindingsExplainDetectedLayoutRiskAndConcreteResults() {
        String source = "\\documentclass{article}\\begin{document}\\begin{tabular}{ll}\\end{tabular} " +
                "email me@example.com github Experience Education Skills Projects \\item Improved latency by 30\\%\\end{document}";

        AnalysisReport report = service.analyze(source, null);

        assertEquals("REVIEW", report.readiness().stream().filter(c -> c.id().equals("layout")).findFirst().orElseThrow().status());
        assertEquals("CHECKED", report.readiness().stream().filter(c -> c.id().equals("evidence")).findFirst().orElseThrow().status());
        assertTrue(report.readiness().stream().allMatch(c -> !c.explanation().isBlank()));
    }

    @Test
    void jobMatchSeparatesMatchedAndMissingTermsWithoutChangingReadiness() {
        AnalysisReport report = service.analyze("Java Spring Boot Kafka and Postgres projects", "Java Spring Boot Kafka Redis Kubernetes scalable");

        assertTrue(report.jobMatch().matched().contains("java"));
        assertTrue(report.jobMatch().matched().contains("spring boot"));
        assertTrue(report.jobMatch().missing().contains("redis"));
        assertTrue(report.jobMatch().missing().contains("kubernetes"));
        assertEquals(report.jobMatch().matchedTerms() + report.jobMatch().missing().size(), report.jobMatch().totalTerms());
    }

    @Test
    void rejectsOversizedInput() {
        assertThrows(IllegalArgumentException.class, () -> service.analyze("x".repeat(512 * 1024 + 1), ""));
        assertThrows(IllegalArgumentException.class, () -> service.analyze("resume", "x".repeat(50_001)));
    }
}
