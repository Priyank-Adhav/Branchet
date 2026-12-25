import { starter } from "../frontend/src/app/core/workspace/starter.ts";
import { execFileSync } from "node:child_process";

export const candidate = {
  displayName: "Anika Rao",
  email: "anika.rao@example.com",
};
const tex = String.raw;
const header = starter
  .split("%-----------EDUCATION")[0]
  .replaceAll("Jon Snow", candidate.displayName)
  .replaceAll("jon.snow@example.com", candidate.email)
  .replace("Castle Black, The North", "Pune, India")
  .replace("+44 7700 900123", "+1 415 555 0147")
  .replaceAll("example-profile", "anikarao")
  .replaceAll("example-user", "anikarao")
  .replaceAll(
    "https://example.com}{example.com",
    "https://anika.example.com}{anika.example.com",
  );

const backend = tex`Cut search latency from \textbf{340 ms to 94 ms} by caching popular routes in \textbf{Redis}.`;
const ml = tex`Trained a \textbf{ranking model} on 62,000 trips, improving top-5 recall from \textbf{71\% to 83\%}.`;
const general = tex`Built a trip planner used by \textbf{4,200 commuters} across three cities.`;

export const roles = [
  {
    name: "main",
    message: "Add transit internship",
    lead: general,
    detail: tex`Connected live arrivals from \textbf{3 transit operators} to a shared route search API in Java and PostgreSQL.`,
    courses:
      "Data Structures, Algorithms, Database Systems, Machine Learning",
  },
  {
    name: "Backend",
    message: "Focus on API performance",
    lead: backend,
    detail: tex`Moved arrival updates to \textbf{Kafka} and made consumers idempotent to prevent duplicate alerts during retries.`,
    courses:
      "Distributed Systems, Databases, Operating Systems, Computer Networks",
  },
  {
    name: "ML Engineer",
    message: "Highlight ranking experiments",
    lead: ml,
    detail: tex`Built a \textbf{Python} evaluation pipeline with time-based splits to measure ranking accuracy on unseen journeys.`,
    courses:
      "Machine Learning, Linear Algebra, Probability, Data Mining, Algorithms",
  },
];
export function resume(role) {
  return (
    header +
    tex`\section{Education}
\resumeSubHeadingListStart
  \resumeSubheading
    {Deccan Institute of Technology}{Aug 2023 -- May 2027}
    {B.Tech. in Computer Science and Engineering}{CGPA: 9.1/10}
  \item \textbf{Relevant Coursework:} ${role.courses}
\resumeSubHeadingListEnd

\section{Experience}
\resumeSubHeadingListStart
  \resumeSubheading
    {Wayline Transit}{May 2026 -- Aug 2026}
    {Software Engineering Intern}{Pune, India}
    \resumeItemListStart
      \resumeItem{${role.lead}}
      \resumeItem{${role.detail}}
      \resumeItem{Instrumented route search with \textbf{Prometheus} and built a Grafana dashboard to track failed queries by operator, helping the team identify and repair two incomplete timetable feeds.}
    \resumeItemListEnd
  \resumeSubheading
    {Fieldnote Research Lab}{Jan 2025 -- Apr 2025}
    {Undergraduate Research Assistant}{Pune, India}
    \resumeItemListStart
      \resumeItem{Wrote a Python importer to reconcile \textbf{1.2 million} sensor readings from 18 air quality stations, flagging calibration errors before they reached the public dataset.}
      \resumeItem{Built a map in \textbf{React} to compare hourly pollution levels against nearby traffic counts across six districts.}
    \resumeItemListEnd
\resumeSubHeadingListEnd

\section{Projects}
\resumeSubHeadingListStart
  \resumeProjectHeading
    {\textbf{Platform Nine} $|$ \emph{Java, Spring Boot, PostgreSQL, Redis, Docker}}
    {\href{https://example.com/platform-nine}{\underline{GitHub}}}
    \resumeItemListStart
      \resumeItem{Implemented expiring seat reservations with row locks in \textbf{PostgreSQL} and verified that no seat was sold twice during a test with \textbf{500 concurrent requests}.}
      \resumeItem{Added idempotency keys to the checkout API so network retries return the original booking receipt.}
    \resumeItemListEnd
  \resumeProjectHeading
    {\textbf{Monsoon Atlas} $|$ \emph{Python, PyTorch, FastAPI, TypeScript}}
    {\href{https://example.com/monsoon-atlas}{\underline{GitHub}}}
    \resumeItemListStart
      \resumeItem{Forecast hourly rainfall from five years of weather observations, reducing mean absolute error by \textbf{18\%} against a seasonal baseline on a held-out monsoon season.}
      \resumeItem{Published forecasts through a \textbf{FastAPI} endpoint and visualised prediction intervals for 24 weather stations.}
    \resumeItemListEnd
\resumeSubHeadingListEnd

\section{Skills}
\begin{itemize}[leftmargin=0.15in, label={}]
  \item{
    \textbf{Languages}{: Java, Python, TypeScript, SQL, C++} \\
    \textbf{Frameworks}{: Spring Boot, FastAPI, Angular, React, PyTorch, scikit-learn} \\
    \textbf{Data \& Infrastructure}{: PostgreSQL, Redis, Kafka, Docker, Linux, GitHub Actions} \\
    \textbf{Testing \& Monitoring}{: JUnit, pytest, k6, Prometheus, Grafana}
  }
\end{itemize}

\section{Achievements}
\resumeSubHeadingListStart
  \resumeSubheading
    {Pune Open Data Challenge}{Oct 2025}
    {First place, urban mobility track}{}
    \resumeItemListStart
      \resumeItem{Led a team of four to map gaps in late-night bus coverage, placing first among \textbf{86 teams}.}
    \resumeItemListEnd
\resumeSubHeadingListEnd
\end{document}`
  );
}

export function compile(content) {
  const result = execFileSync(
    "docker",
    [
      "run",
      "--pull=never",
      "--rm",
      "-i",
      "--runtime=runsc",
      "--network=none",
      "--read-only",
      "--user=10001:10001",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--memory=512m",
      "--memory-swap=512m",
      "--pids-limit=64",
      "--cpus=1",
      "--log-driver=none",
      "--tmpfs",
      "/work:rw,nosuid,nodev,noexec,size=32m,uid=10001,gid=10001",
      "--tmpfs",
      "/tmp:rw,nosuid,nodev,noexec,size=16m,uid=10001,gid=10001",
      "-w",
      "/work",
      "-e",
      "HOME=/tmp",
      "-e",
      "TEXMFVAR=/tmp/texmf-var",
      "-e",
      "openout_any=p",
      "--entrypoint=/bin/sh",
      "resume-texlive-sandbox:local",
      "-ec",
      "cat > main.tex; timeout 20 pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error main.tex >&2; cat main.pdf",
    ],
    {
      input: content,
      timeout: 30000,
      maxBuffer: 5 * 1024 * 1024,
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  return result;
}
