// Fictional responses for the local recording only. No external AI, analytics or account traffic.
import { writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
const date = "2026-10-12T09:30:00Z";
const prompt = "Tailor this for a search role. Use my ranking experiment.";
const library = [
  [
    "Experience",
    "Search ranking experiment",
    "Evaluated 62,000 trips at Wayline Transit. The new model raised top-5 recall from 71% to 83%.",
  ],
  [
    "Project",
    "Platform Nine",
    "Built a seat reservation service with Java and PostgreSQL. Tested 500 simultaneous bookings.",
  ],
  [
    "Experience",
    "Route search API",
    "Cached popular routes in Redis and reduced search latency from 340 ms to 94 ms.",
  ],
  [
    "Award",
    "Pune Open Data Challenge",
    "Led a team of four to first place in the urban mobility track.",
  ],
  [
    "Project",
    "Monsoon Atlas",
    "Forecast local rainfall with PyTorch using five years of weather observations.",
  ],
].map(([category, title, content], i) => ({
  category,
  title,
  content,
  id: String(i),
  updatedAt: date,
  createdAt: date,
}));
const checks = [
  ["Contact information", "Email address and phone number found."],
  [
    "Section headings",
    "Education, Experience, Projects and Skills are clearly labeled.",
  ],
  ["Dates and experience", "Work experience includes dates and job titles."],
  ["Readable text", "The preview contains selectable text."],
  ["Layout", "Check the reading order of your contact details."],
].map(([title, explanation], i) => ({
  id: String(i),
  title,
  explanation,
  status: i === 4 ? "REVIEW" : "CHECKED",
}));
const title = "Search engineering";
const diff = String.raw`- Built a trip planner used by 4,200 commuters.
+ Trained a ranking model on 62,000 trips.
+ Improved top-5 recall from 71% to 83%.`;
export function fixture(versions, variants) {
  let confirmed = false,
    restored = false;
  const search = {
    ...versions[2],
    branch: "Search",
    id: "ae719c4",
    message: "Search ranking results",
  };
  const earlier = {
    ...versions[0],
    branch: "ML Engineer",
    id: "bae821f",
    message: "Lead with trip planner",
    createdAt: "2026-10-08T10:05:00Z",
  };
  const latest = { ...versions[2], createdAt: date };
  const history = [
    latest,
    earlier,
    ...["Add Fieldnote internship", "Include Monsoon Atlas", "First draft"].map(
      (message, i) => ({
        ...earlier,
        id: "feaa53" + i,
        message,
        createdAt: "2026-09-2" + (5 - i) + "T11:30:00Z",
      }),
    ),
  ];
  const root = "/api/projects/demo";
  const restore = {
    ...earlier,
    id: "bd27afe",
    message: "Restored an earlier version",
    createdAt: "2026-10-12T10:30:00Z",
  };
  return (path, req, res) => {
    const reply = (v) =>
      res
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify(v));
    if (path.includes("/compare/"))
      return res
        .writeHead(200, { "Content-Type": "text/plain" })
        .end("@@ Experience · Wayline Transit @@\n" + diff);
    if (path.endsWith("/restore")) {
      restored = true;
      return reply(restore);
    }
    if (path.endsWith("/confirm")) {
      confirmed = true;
      return reply(search);
    }
    if (confirmed && path.endsWith("/variants"))
      return reply([
        ...variants,
        { name: "Search", head: search.id, isDefault: false },
      ]);
    if (path.endsWith("/shares") && req.method === "POST")
      return reply({ token: "sample-link" });
    const rows = {
      [root + "/variants/ML Engineer/versions"]: restored
        ? [restore, ...history]
        : history,
      [root + "/variants/Search/versions"]: [search],
      [root + "/analysis"]: {
        readiness: checks,
        jobMatch: {
          matchedTerms: 6,
          totalTerms: 8,
          matched: [
            "Python",
            "PyTorch",
            "SQL",
            "Kafka",
            "PostgreSQL",
            "Docker",
          ],
          missing: ["Airflow", "Kubernetes"],
        },
      },
      [root + "/shares"]: [
        {
          id: "demo",
          versionId: search.id,
          createdAt: date,
          expiresAt: "2026-10-19T09:30:00Z",
          viewCount: 4,
          token: "sample-link",
        },
      ],
      "/api/compiles": { state: "SUCCEEDED", id: "demo" },
      "/api/career-library": library,
      "/api/ai/chats": [
        { id: "demo", title, createdAt: date, updatedAt: date },
      ],
      "/api/ai/chats/demo/turns": {
        messages: [
          { role: "user", content: prompt },
          {
            role: "assistant",
            content:
              "I led with your **ranking experiment** and kept the original draft intact.",
          },
        ].map((r, i) => ({ ...r, id: String(i), createdAt: date })),
        toolActivity: [],
        pendingActions: [
          {
            id: "demo",
            targetVariant: "Search",
            sourceVariant: "ML Engineer",
            diff,
            status: "PENDING",
            content: search.content,
          },
        ],
      },
    };
    if (Object.hasOwn(rows, path)) return reply(rows[path]);
  };
}
export async function tour({ js, click, shot, send }) {
  const dock = (n) => click(".tool-dock .dock-row button:nth-child(" + n + ")");
  const input = async (selector, value) => {
    await js(
      `(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event("input",{bubbles:true}));})()`,
    );
    await wait(65);
  };
  const pos = {};
  pos.history = await dock(5);
  const chooseBefore = () =>
    js(
      `(()=>{const el=document.querySelector('.history-compare select');el.selectedIndex=1;el.dispatchEvent(new Event("change",{bubbles:true}));})()`,
    );
  await chooseBefore();
  await shot("history");
  pos.compare = await click(".history-compare button");
  await shot("diff");
  await js("window.confirm=()=>true");
  pos.restore = await click(".version-row:nth-of-type(2) .restore-button");
  await wait(500);
  await dock(5);
  await chooseBefore();
  await shot("restored");
  pos.library = await dock(6);
  await shot("library");
  pos.chat = await dock(2);
  await input(".settings-grid input[type=password]", "offline-fixture");
  await input("#ai-model", "gpt-4o-mini");
  await click(".setup-footer button");
  await click(".context-line button");
  await click(".context-picker label:nth-child(2) input");
  await click(".context-line button");
  await shot("chat");
  await input(".message-input", prompt);
  await shot("question");
  pos.send = await click(".composer-actions button");
  await shot("answer");
  pos.review = await click(".proposal summary");
  await js("document.querySelector('.messages').scrollTop=9999");
  await shot("review");
  pos.confirm = await click(".proposal button");
  await wait(800);
  await dock(1);
  await shot("search");
  pos.ats = await dock(4);
  await click(".analyze-button");
  await shot("ats");
  pos.match = await dock(3);
  await input(
    ".job-description textarea",
    "Search engineer • Python, PyTorch, SQL and PostgreSQL. Experience with Kafka, Docker, Airflow and Kubernetes.",
  );
  await shot("description");
  pos.check = await click(".analyze-button");
  await shot("match");
  pos.share = await click(".editor-topbar .share-action");
  await shot("links");
  pos.create = await click(".share-panel .create-link");
  await wait(200);
  await js(
    "document.querySelector('.share-dialog input').value='https://branchet.vercel.app/api/shared/sample-link'",
  );
  await shot("link");
  writeFileSync("out/targets.json", JSON.stringify(pos));
}
