import { browser } from "./browser.mjs";
import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
const readme = process.argv.includes("--readme");
const stills = process.argv.includes("--stills");
const files = {
  hills: "hills.png",
  mark: "../frontend/public/assets/branchet-mark.svg",
};
for (const id of ["role0", "role1", "role2", "menu0", "menu1"])
  files[id] = "out/" + id + ".png";
await browser(async (send, js) => {
  await js(
    "const images={}, positions=" + readFileSync("out/positions.json", "utf8"),
  );
  for (const [key, file] of Object.entries(files)) {
    const type = file.endsWith(".svg") ? "svg+xml" : file.split(".").pop();
    const src =
      "data:image/" + type + ";base64," + readFileSync(file).toString("base64");
    await js(
      `images.${key}=new Image();images.${key}.src='${src}';images.${key}.decode()`,
    );
  }
  await js(readFileSync("film.js", "utf8"));
  if (readme) await js(readFileSync("readme.js", "utf8"));
  const render = async (t) =>
    Buffer.from(
      await js((readme ? "readmeFrame" : "frame") + "(" + t + ")"),
      "base64",
    );
  if (stills) {
    for (const t of [1.6, 3, 5, 6.8, 9.3, 11, 14])
      writeFileSync("out/frame-" + t + ".jpg", await render(t));
    return;
  }
  const audio = existsSync("out/score.wav")
    ? [
        "-i",
        "out/score.wav",
        "-af",
        "afade=t=out:st=14.55:d=0.45",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
      ]
    : [];
  const fps = readme ? 30 : 60;
  const duration = readme ? 12 : 15;
  const output = readme
    ? [
        "-loop",
        "0",
        "-c:v",
        "libwebp_anim",
        "-quality",
        "81",
        "-compression_level",
        "4",
        "out/preview.webp",
      ]
    : [
        ...audio,
        "-t",
        String(duration),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "16",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "out/Branchet.mp4",
      ];
  const encoder = spawn(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-vcodec",
      readme ? "png" : "mjpeg",
      "-i",
      "pipe:0",
      ...output,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const done = once(encoder, "exit");
  for (let i = 0; i < duration * fps; i++) {
    if (!encoder.stdin.write(await render((readme ? 1.25 : 0) + i / fps)))
      await once(encoder.stdin, "drain");
  }
  encoder.stdin.end();
  if ((await done)[0] !== 0) throw Error("Encoding failed");
  if (readme)
    copyFileSync("out/preview.webp", "../docs/assets/branchet-tour.webp");
});
