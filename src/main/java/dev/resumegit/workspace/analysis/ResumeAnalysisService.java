package dev.resumegit.workspace.analysis;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class ResumeAnalysisService {
    private static final int MAX_SOURCE_CHARS = 512 * 1024;
    private static final int MAX_JOB_CHARS = 50_000;
    private static final Pattern WORD = Pattern.compile("[a-zA-Z][a-zA-Z+#.]{1,}");
    private static final Set<String> STOP_WORDS = Set.of("about", "able", "across", "after", "also", "and", "are", "as", "at", "be", "been", "but", "by", "can", "candidate", "computer", "development", "experience", "for", "from", "have", "if", "in", "include", "including", "into", "is", "it", "job", "knowledge", "looking", "must", "new", "of", "on", "or", "our", "professional", "role", "skills", "strong", "such", "that", "the", "their", "this", "to", "using", "we", "will", "with", "work", "you", "your");
    private static final List<String> SKILLS = List.of("java", "spring boot", "spring", "kafka", "redis", "postgresql", "postgres", "sql", "python", "c++", "typescript", "javascript", "react", "node.js", "fastapi", "docker", "kubernetes", "aws", "azure", "gcp", "microservices", "rest api", "graphql", "git", "linux", "machine learning", "deep learning", "pytorch", "tensorflow", "scikit-learn", "data structures", "algorithms", "ci/cd", "prometheus", "grafana", "mongodb", "html", "css", "solidity");

    public AnalysisReport analyze(String source, String jobDescription) {
        if (source == null || source.isBlank() || source.length() > MAX_SOURCE_CHARS)
            throw new IllegalArgumentException("Resume source must contain up to 512 KiB of text.");
        if (jobDescription != null && jobDescription.length() > MAX_JOB_CHARS)
            throw new IllegalArgumentException("Job description must be 50,000 characters or less.");
        String plain = source.replace("\\%", " percent ").replaceAll("(?m)(?<!\\\\)%.*$", " ")
                .replaceAll("\\\\[A-Za-z@]+\\*?(\\[[^]]*])?", " ")
                .replaceAll("[{}$&\\\\]", " ").toLowerCase(Locale.ROOT);
        List<AnalysisReport.Check> checks = new ArrayList<>();
        add(checks, "document", "Document structure", source.contains("\\begin{document}") && source.contains("\\end{document}"), "A complete document environment was found.", "Add a document class and matching document start/end commands.");
        add(checks, "contact", "Contact details", plain.matches("(?s).*\\b[\\w.+-]+@[\\w.-]+\\.[a-z]{2,}\\b.*") && (plain.contains("linkedin") || plain.contains("github") || plain.matches("(?s).*\\+?\\d[\\d ()-]{7,}\\d.*")), "An email and another contact method appear in the source.", "Add an email address and one other contact method as ordinary text near your name.");
        boolean sections = containsSection(plain, "experience", "work experience", "employment", "education", "skills", "projects");
        add(checks, "sections", "Recognizable section headings", sections, "Common resume section names are present.", "Use clear headings such as Experience, Education, Skills, and Projects where relevant.");
        boolean layoutRisk = Pattern.compile("\\\\begin\\s*\\{(tabular|tabularx|multicols|multicols\\*|minipage)\\}|\\\\(includegraphics|begin\\{tikzpicture\\}|fancyhdr|lhead|rhead|chead)").matcher(source).find();
        add(checks, "layout", "Reading-order risk", !layoutRisk, "No common multi-column, table, image, or header/footer layout commands were detected.", "Complex tables, columns, graphics, and headers/footers can be read out of order. Review the compiled PDF by selecting and copying its text; this source check cannot inspect the PDF parser output.");
        boolean bullets = Pattern.compile("(?m)^\\s*(\\\\item|[-*•])\\s*").matcher(source).find();
        add(checks, "bullets", "Scannable achievement statements", bullets, "Bullet-style statements were detected.", "Use concise bullet statements for experience and project accomplishments where appropriate.");
        boolean evidence = Pattern.compile("\\b\\d+(?:\\.\\d+)?\\s*(%|percent|x|k|m|users|requests|ms|seconds|hours|days)\\b", Pattern.CASE_INSENSITIVE).matcher(plain).find();
        add(checks, "evidence", "Concrete results", evidence, "At least one quantified result appears in the text.", "Where accurate, describe outcomes with concrete numbers. Do not invent metrics.");
        AnalysisReport.Match match = jobDescription == null || jobDescription.isBlank()
                ? new AnalysisReport.Match(0, 0, List.of(), List.of()) : match(plain, jobDescription);
        return new AnalysisReport(List.copyOf(checks), match);
    }

    private static void add(List<AnalysisReport.Check> checks, String id, String title, boolean passed, String good, String advice) {
        checks.add(new AnalysisReport.Check(id, title, passed ? "CHECKED" : "REVIEW", passed ? good : advice));
    }

    private static boolean containsSection(String text, String... names) {
        for (String name : names) if (text.contains(name)) return true;
        return false;
    }

    private static AnalysisReport.Match match(String resume, String job) {
        String normalizedJob = job.toLowerCase(Locale.ROOT);
        Map<String, Integer> counts = new LinkedHashMap<>();
        var matcher = WORD.matcher(normalizedJob);
        while (matcher.find()) {
            String word = matcher.group().toLowerCase(Locale.ROOT);
            if (word.length() >= 4 && !STOP_WORDS.contains(word)) counts.merge(word, 1, Integer::sum);
        }
        Set<String> terms = new LinkedHashSet<>();
        SKILLS.stream().filter(skill -> normalizedJob.contains(skill)).forEach(terms::add);
        counts.entrySet().stream().sorted(Map.Entry.<String, Integer>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                .limit(20).map(Map.Entry::getKey).forEach(terms::add);
        List<String> matched = terms.stream().filter(term -> containsTerm(resume, term)).toList();
        List<String> missing = terms.stream().filter(term -> !containsTerm(resume, term)).toList();
        return new AnalysisReport.Match(matched.size(), terms.size(), matched, missing);
    }

    private static boolean containsTerm(String text, String term) {
        String regex = "(?<![a-z0-9])" + Pattern.quote(term.toLowerCase(Locale.ROOT)) + "(?![a-z0-9])";
        return Pattern.compile(regex).matcher(text).find();
    }
}
