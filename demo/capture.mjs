import { fixture, tour } from "./story.mjs";
import { browser } from "./browser.mjs";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";

mkdirSync("out", { recursive: true });
import { candidate, roles, resume, compile } from "./resumes.mjs";
const project = {
  id: "demo",
  name: "Engineering",
  defaultBranch: "main",
  createdAt: "2026-04-02T10:00:00Z",
};
const variants = roles.map(({ name }, i) => ({
  name,
  head: "version" + i,
  isDefault: !i,
}));
const versions = roles.map((role, i) => ({
  id: variants[i].head,
  branch: role.name,
  message: role.message,
  createdAt: project.createdAt,
  fileName: "main.tex",
  content: resume(role),
}));
const respond = fixture(versions, variants);
let signedIn = false;
const pdfs = new Map();
for (const [i, version] of versions.entries()) {
  const pdf = process.argv.includes("--reuse-pdfs")
    ? readFileSync("out/role" + i + ".pdf")
    : compile(version.content);
  writeFileSync("out/role" + i + ".pdf", pdf);
  pdfs.set(createHash("sha256").update(version.content).digest("hex"), pdf);
}
const original = {
  ...versions[0],
  content: versions[0].content.replace("4,200", "800"),
};
const firstPdf = process.argv.includes("--reuse-pdfs")
  ? readFileSync("out/early.pdf")
  : compile(original.content);
writeFileSync("out/early.pdf", firstPdf);
pdfs.set(createHash("sha256").update(original.content).digest("hex"), firstPdf);
let saved = false;
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const path = decodeURIComponent(url.pathname);
  if (path.startsWith("/api/")) {
    if (!signedIn && path === "/api/auth/me") return res.writeHead(401).end();
    if (path === "/api/projects/demo/versions" && req.method === "POST") {
      saved = true;
      return res
        .writeHead(201, { "Content-Type": "application/json" })
        .end(JSON.stringify({ ...versions[0], id: "7de3e81" }));
    }
    if (path === "/api/compiles/demo/pdf")
      return res
        .writeHead(200, { "Content-Type": "application/pdf" })
        .end(readFileSync("out/role0.pdf"));
    if (!saved && path.endsWith("/variants/main/versions"))
      return res
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify([original]));
    if (respond(path, req, res)) return;
    if (path.endsWith("/preview")) {
      const data = pdfs.get(url.searchParams.get("sourceHash"));
      if (!data) return res.writeHead(204).end();
      return res
        .writeHead(200, { "Content-Type": "application/pdf" })
        .end(data);
    }
    const rows = {
      "/api/auth/me": candidate,
      "/api/auth/csrf": { token: "fixture", headerName: "X-CSRF-TOKEN" },
      "/api/projects": [project],
      "/api/projects/demo/variants": variants,
      "/api/projects/demo/preference": { lastVariant: "main" },
    };
    const version = versions.find((v) =>
      path.endsWith("/" + v.branch + "/versions"),
    );
    return res
      .writeHead(200, { "Content-Type": "application/json" })
      .end(JSON.stringify(version ? [version] : (rows[path] ?? [])));
  }
  const file = path === "/" ? "/index.html" : path;
  const type = {
    mjs: "text/javascript",
    js: "text/javascript",
    css: "text/css",
    html: "text/html",
    svg: "image/svg+xml",
    webp: "image/webp",
  }[file.split(".").pop()];
  if (type && /^\/(assets\/(pdfjs\/)?)?[\w.-]+$/.test(file)) {
    try {
      const data = readFileSync("../frontend/dist/frontend/browser" + file);
      return res
        .writeHead(200, {
          "Content-Type": type,
          "Content-Security-Policy":
            "connect-src 'self' blob: data:; script-src 'self' blob: 'wasm-unsafe-eval'",
        })
        .end(data);
    } catch {}
  }
  res.writeHead(404).end();
});
server.listen(0, "127.0.0.1");
try {
  await browser(async (send, js) => {
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 810,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await send("Page.navigate", {
      url: "http://127.0.0.1:" + server.address().port,
    });
    async function click(selector) {
      const el = "document.querySelector(" + JSON.stringify(selector) + ")";
      for (let i = 0; i < 60; i++) {
        if (await js("!!" + el + " && !" + el + ".disabled")) {
          const pos = await js(
            "(()=>{const r=" +
              el +
              ".getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()",
          );
          console.log(selector, pos);
          await js(el + ".click()");
          return pos;
        }
        await wait(100);
      }
      throw Error(
        selector +
          " missing: " +
          (await js("document.body.innerText.slice(0,250)")),
      );
    }
    async function shot(name) {
      await wait(450);
      for (let i = 0; i < 80; i++) {
        if (
          await js(
            `!!document.querySelector('.pdf-viewer[aria-busy="false"] canvas')`,
          )
        )
          break;
        if (i === 79) throw Error("PDF did not render for " + name);
        await wait(100);
      }
      const { data } = await send("Page.captureScreenshot");
      writeFileSync("out/" + name + ".png", Buffer.from(data, "base64"));
    }
    async function stillFast(name) {
      const { data } = await send("Page.captureScreenshot");
      writeFileSync("out/" + name + ".png", Buffer.from(data, "base64"));
    }
    async function still(name) {
      await wait(850);
      const { data } = await send("Page.captureScreenshot");
      writeFileSync("out/" + name + ".png", Buffer.from(data, "base64"));
    }
    await still("home");
    signedIn = true;
    await send("Page.reload");
    await still("dashboard");
    await click(".project-open");
    const positions = [];
    for (let i = 0; i < 3; i++) {
      for (let attempt = 0; attempt < 60; attempt++) {
        if (await js("!!document.querySelector('.cm-content')")) break;
        await wait(100);
      }
      await click(".section-jumps button");
      await wait(200);
      await js(`(() => {
        const heading = Array.from(document.querySelectorAll('.cm-line')).find(el=>el.textContent.includes('{Experience}'));
        if (!heading) throw Error("Experience section missing");
        heading.scrollIntoView({block:"center", behavior:"instant"});
        let parent = heading.parentElement;
        while (parent && parent.scrollHeight <= parent.clientHeight) parent = parent.parentElement;
        if(parent) parent.scrollTop += heading.getBoundingClientRect().top - 180;
      })()`);
      await wait(100);
      if (i === 0) {
        await shot("early");
        await js(`(()=>{
          const root=document.querySelector('.cm-content');
          root.focus();
          const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
          while(walker.nextNode()){
            const n=walker.currentNode, start=n.data.indexOf("800 commuters");
            if(start<0)continue;
            window.getSelection().setBaseAndExtent(n,start,n,start+3);
            return true;
          }
          throw Error("Target number missing");
        })()`);
        await wait(150);
        for (const [index, text] of [..."4,200"].entries()) {
          await send("Input.insertText", { text });
          await wait(110);
          await stillFast("edit" + index);
        }
        await js("document.activeElement.blur()");
        await shot("edited");
        await click(".editor-topbar .compile-action");
        await wait(300);
        await js(
          `(()=>{const e=document.querySelector(".version-message input"); e.value='Update ridership';e.dispatchEvent(new Event('input',{bubbles:true}));})()`,
        );
        await shot("compiled");
        await click(".editor-topbar .save-action");
        await shot("saved");
        await wait(2600);
      }
      await shot("role" + i);
      if (i < 2) {
        positions.push(await click(".editor-topbar .picker-trigger"));
        await shot("menu" + i);
        positions.push(
          await click(
            ".editor-topbar .picker-option:nth-child(" + (i + 2) + ")",
          ),
        );
        await wait(200);
      }
    }
    writeFileSync("out/positions.json", JSON.stringify(positions));
    await tour({ js, click, shot, send });
  });
} finally {
  server.close();
}
