package dev.resumegit.workspace.analysis;

import java.util.List;

public record AnalysisReport(List<Check> readiness, Match jobMatch) {
    public record Check(String id, String title, String status, String explanation) { }
    public record Match(int matchedTerms, int totalTerms, List<String> matched, List<String> missing) { }
}
