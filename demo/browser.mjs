import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function browser(work) {
  const profile = mkdtempSync(join(tmpdir(), "branchet-capture-"));
  const chrome = spawn(
    "chromium",
    [
      "--headless",
      "--disable-gpu",
      "--disable-background-networking",
      "--no-first-run",
      "--user-data-dir=" + profile,
      "--remote-debugging-pipe",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"] },
  );
  let serial = 0,
    buffer = "",
    sessionId;
  const pending = new Map();
  chrome.stdio[4].setEncoding("utf8").on("data", (chunk) => {
    const messages = (buffer + chunk).split("\0");
    buffer = messages.pop();
    for (const message of messages) {
      const { id, result, error } = JSON.parse(message);
      if (pending.has(id)) {
        const { resolve, reject } = pending.get(id);
        pending.delete(id);
        if (error) reject(Error(error.message));
        else resolve(result);
      }
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++serial;
      pending.set(id, { resolve, reject });
      chrome.stdio[3].write(
        JSON.stringify({ method, params, id, sessionId }) + "\0",
      );
    });
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails)
      throw Error(r.exceptionDetails.exception?.description || expression);
    return r.result.value;
  };
  try {
    const { targetId } = await send("Target.createTarget", {
      url: "about:blank",
    });
    ({ sessionId } = await send("Target.attachToTarget", {
      targetId,
      flatten: true,
    }));
    await work(send, evaluate);
  } finally {
    chrome.kill();
    await new Promise((resolve) => chrome.once("exit", resolve));
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}
