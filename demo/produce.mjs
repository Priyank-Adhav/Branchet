import { browser } from "./browser.mjs";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
const parts = [
  [0, 12, "home dashboard"],
  [12, 20, "early edit0 edit1 edit2 edit3 edit4 edited compiled saved"],
  [20, 33, "role0 role1 role2 menu0 menu1"],
  [33, 45, "role2 history diff restored"],
  [45, 53, ""],
  [53, 61, "restored library"],
  [61, 73, "chat question answer review search"],
  [73, 79, "ats description match"],
  [79, 85, "match links link sheet"],
  [85, 90, ""],
];
mkdirSync("out/shots", { recursive: true });
const samples = [
  0.94, 3.12, 5, 8, 10.9, 13.3, 14.32, 15.9, 17, 18.94, 21.56, 24.8, 26.7, 31,
  34, 36, 38, 41.2, 43.3, 47, 48, 51.96, 54, 55.78, 57.5, 60.5, 62, 63, 64.9,
  66.93, 69.74, 71.92, 74.4, 76.5, 78, 80.37, 81.54, 82.9, 84.5, 88,
];
const proof = process.argv.includes("--proof");
const tasks = parts.filter(
  ([t]) => !process.argv.includes("--only") || process.argv.includes(String(t)),
);
async function worker() {
  await browser(async (send, js) => {
    await js(
      "const images={},positions=" +
        readFileSync("out/positions.json", "utf8") +
        ",targets=" +
        readFileSync("out/targets.json", "utf8"),
    );
    const load = async (key, file) => {
      const type = file.endsWith(".svg") ? "svg+xml" : "png";
      const src =
        "data:image/" +
        type +
        ";base64," +
        readFileSync(file).toString("base64");
      await js(
        `images.${key}=new Image();images.${key}.src='${src}';images.${key}.decode()`,
      );
    };
    await load("hills", "hills.png");
    await load("mark", "../frontend/public/assets/branchet-mark.svg");
    await js(readFileSync("film.js", "utf8") + readFileSync("tour.js", "utf8"));
    const render = async (t) =>
      Buffer.from(await js("tourFrame(" + t + ")"), "base64");
    while (tasks.length) {
      const [from, to, names] = tasks.shift();
      for (const id of names.split(" ").filter(Boolean))
        await load(id, "out/" + id + ".png");
      if (from===20) writeFileSync("out/Branchet-cover.jpg",Buffer.from(await js("cover()"),"base64"));
      if (proof) {
        for (const t of samples.filter((t) => t >= from && t < to))
          writeFileSync(
            "out/shots/" +
              String(Math.round(t * 100)).padStart(4, "0") +
              ".jpg",
            await render(t),
          );
      } else {
        const encoder = spawn(
          "ffmpeg",
          [
            "-y",
            "-loglevel",
            "error",
            "-f",
            "image2pipe",
            "-framerate",
            "60",
            "-vcodec",
            "mjpeg",
            "-i",
            "pipe:0",
            "-threads",
            "3",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "17",
            "-pix_fmt",
            "yuv420p",
            "-g",
            "60",
            "-bf",
            "0",
            "out/part" + from + ".mp4",
          ],
          { stdio: ["pipe", "ignore", "inherit"] },
        );
        const done = once(encoder, "exit");
        for (let n = from * 60; n < to * 60; n++) {
          if (!encoder.stdin.write(await render(n / 60)))
            await once(encoder.stdin, "drain");
        }
        encoder.stdin.end();
        if ((await done)[0]) throw Error("Video encoding failed");
      }
      console.log("Finished", from, to);
      await js(
        "for (const key in images) if(!['mark','hills'].includes(key)) delete images[key]",
      );
    }
  });
}
if (!process.argv.includes("--join"))
  await Promise.all(
    Array.from({ length: proof ? 1 : Math.min(3, tasks.length) }, worker),
  );
if (!proof && !process.argv.includes("--only")) {
  writeFileSync(
    "out/parts.txt",
    parts.map(([t]) => "file part" + t + ".mp4").join("\n"),
  );
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "concat",
    "-i",
    "out/parts.txt",
    "-c",
    "copy",
    "out/visual.mp4",
  ]);
}
