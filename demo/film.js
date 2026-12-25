// Timeline in seconds. Coordinates inside the workspace use Angular CSS pixels.
const canvas = document.createElement("canvas");
canvas.width = 1920;
canvas.height = 1080;
const c = canvas.getContext("2d", { alpha: false });
const ink = "#173627",
  lime = "#c4ee78",
  cream = "#f7faf1";
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * x * (10 + x * (-15 + 6 * x));
const mix = (a, b, k) => a + (b - a) * k;
const beat = (t, start, duration) => ease(clamp((t - start) / duration));
function box(x, y, w, h, r, color) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}
function text(label, x, y, size, color = ink, align = "center", weight = 700) {
  c.font = weight + " " + size + 'px "Liberation Sans",sans-serif';
  c.letterSpacing = -size * 0.047 + "px";
  c.textAlign = align;
  c.fillStyle = color;
  c.fillText(label, x, y);
}
function layer(alpha, draw) {
  if (alpha <= 0) return;
  c.save();
  c.globalAlpha *= alpha;
  draw();
  c.restore();
}
function dot(x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function background(t) {
  const drift = 32 * Math.cos((t * Math.PI) / 15);
  c.drawImage(images.hills, -48 + drift, -27 + drift * 0.45, 2016, 1134);
}
function wordmark(x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.drawImage(images.mark, -245, -85, 122, 122);
  text("Branchet", -117, 7, 94, ink, "left");
  c.restore();
}
function intro(t) {
  wordmark(960, 135, 0.63);
  const appear = beat(t, 0.23, 0.54);
  text("One resume.", 960, 356 - 60 * appear, 115);
  layer(appear, () =>
    text("Two different roles.", 960, 410, 107, ink, "center", 400),
  );
  c.lineWidth = 9;
  c.lineCap = "round";
  for (const i of [-1, 1]) {
    const k = beat(t, i < 0 ? 0.32 : 0.56, 0.68);
    const y = 689 + i * 94;
    c.save();
    c.strokeStyle = ink;
    c.setLineDash([600 * k, 800]);
    c.beginPath();
    c.moveTo(730, 689);
    c.lineTo(845, 689);
    c.bezierCurveTo(995, 689, 900, y, 1060, y);
    c.lineTo(1180, y);
    c.stroke();
    c.restore();
    layer(beat(t, i < 0 ? 0.73 : 0.97, 0.34), () => {
      const x = 1080 + (1 - k) * 68;
      box(x, y - 62, 435, 124, 38, i < 0 ? ink : cream);
      dot(x + 54, y, 17, i < 0 ? lime : ink);
      text(
        i < 0 ? "Backend" : "ML Engineer",
        x + 98,
        y + 17,
        51,
        i < 0 ? cream : ink,
        "left",
      );
    });
  }
  box(410, 621, 348, 136, 40, lime);
  box(464, 657, 50, 63, 7, ink);
  for (let i = 0; i < 3; i++)
    box(476, 673 + i * 12, i === 2 ? 16 : 26, 4, 2, lime);
  text("main", 548, 707, 59, ink, "left");
  dot(838, 689, 14, ink);
}
const keys = [
  [0, 1.16, 125, 70],
  [3, 1.16, 125, 70],
  [4.03, 2.72, 60, 119],
  [5.29, 2.72, 60, 119],
  [6.22, 2.55, -1721, -192],
  [7.48, 2.61, -1784, -207],
  [8.42, 2.72, 60, 119],
  [9.52, 2.72, 60, 119],
  [10.48, 2.55, -1721, -192],
  [11.78, 2.61, -1784, -207],
  [12.68, 1.16, 125, 70],
];
function camera(t) {
  let last = keys[0];
  for (const key of keys.slice(1)) {
    if (t <= key[0])
      return last
        .slice(1)
        .map((v, i) => mix(v, key[i + 1], beat(t, last[0], key[0] - last[0])));
    last = key;
  }
  return last.slice(1);
}
function caption(label, t, start, end, x, y) {
  const a = beat(t, start, 0.26) * (1 - beat(t, end - 0.24, 0.24));
  layer(a, () => {
    c.font = '700 39px "Liberation Sans",sans-serif';
    c.letterSpacing = "-1.833px";
    const w = c.measureText(label).width + 110;
    if (y === 810) {
      x = 1130 - w / 2;
      box(x - 14, y - 14, w + 28, 110, 55, cream);
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(1112, y + 6);
      c.lineTo(1130, y - 17);
      c.lineTo(1148, y + 6);
      c.fill();
    } else {
      // Fade the next job out of focus beneath the annotation.
      const paper = c.createLinearGradient(0, 768, 0, 1080);
      paper.addColorStop(0, "rgba(255,255,255,0)");
      paper.addColorStop(0.44, "rgba(255,255,255,.98)");
      paper.addColorStop(1, "white");
      c.fillStyle = paper;
      c.fillRect(0, 768, 1920, 312);
      x = 960 - w / 2;
    }
    c.translate(x, y + 24 * (1 - a));
    box(0, 0, w, 82, 41, ink);
    dot(43, 41, 11, lime);
    text(label, 73, 55, 39, cream, "left");
  });
}
function pointer(t, x, y) {
  const clicks = [4, 5.25, 8.45, 9.55];
  const age = t - Math.max(...clicks.filter((v) => v <= t));
  c.save();
  c.translate(x, y);
  if (age < 0.46) {
    const k = age / 0.46;
    layer(1 - k, () => {
      c.strokeStyle = "#598e27";
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, 12 + 62 * k, 0, 7);
      c.stroke();
    });
  }
  const s = age < 0.24 ? 1 - 0.21 * Math.sin((age * Math.PI) / 0.24) : 1;
  c.scale(s, s);
  c.shadowColor = "#13271366";
  c.shadowBlur = 10;
  c.shadowOffsetY = 6;
  const arrow = new Path2D("M0 0 L8 60 L23 45 L37 71 L49 64 L34 39 L56 35 Z");
  c.fillStyle = ink;
  c.strokeStyle = "white";
  c.lineWidth = 6;
  c.lineJoin = "round";
  c.stroke(arrow);
  c.fill(arrow);
  c.restore();
}
function workspace(t) {
  const [scale, x, y] = camera(t);
  const role = t < 5.25 ? 0 : t < 9.55 ? 1 : 2;
  const menu = (t >= 4 && t < 5.25) || (t >= 8.45 && t < 9.55);
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.shadowColor = "#152f233e";
  c.shadowBlur = 55;
  c.shadowOffsetY = 28;
  box(-5, -5, 1450, 820, 28, "#fbfff6");
  c.shadowColor = "transparent";
  c.beginPath();
  c.roundRect(0, 0, 1440, 810, 24);
  c.clip();
  c.drawImage(images["role" + role], 0, 0, 1440, 810);
  if (menu) {
    const k = beat(t, role === 0 ? 4 : 8.45, 0.16);
    c.save();
    c.beginPath();
    c.rect(0, 0, 1440, 50 + 220 * k);
    c.clip();
    c.drawImage(images["menu" + role], 0, 0, 1440, 810);
    c.restore();
    layer(beat(t, role === 0 ? 4.84 : 9.16, 0.18), () =>
      box(267, 137 + role * 42, 255, 39, 8, "#a7db5f44"),
    );
  }
  if (role) {
    const start = role === 1 ? 6.05 : 10.29;
    const k = beat(t, start, 0.42) * (1 - beat(t, start + 1.29, 0.28));
    c.globalCompositeOperation = "multiply";
    box(751, 322, (role === 1 ? 457 : 489) * k, 17, 5, "#d3f79d");
  }
  c.restore();
  caption("Choose a variant", t, 4.05, 5.32, 470, 810);
  caption("Same resume, different focus", t, 6.08, 7.7, 530, 889);
  caption("Try another role", t, 8.46, 9.6, 465, 810);
  caption("Each variant keeps its own edits", t, 10.32, 12.08, 505, 889);
  const cursorKeys = [
    [2.5, 715, 480],
    [3, 587, 326],
    [3.95, ...positions[0]],
    [4.28, ...positions[0]],
    [5.08, ...positions[1]],
    [5.35, ...positions[1]],
    [6.36, 1219, 335],
    [7.45, 1219, 335],
    [8.41, ...positions[2]],
    [8.66, ...positions[2]],
    [9.43, ...positions[3]],
    [9.65, ...positions[3]],
    [10.67, 1251, 335],
    [11.76, 1251, 335],
    [12.6, 1210, 695],
  ];
  let [at, u, v] = cursorKeys[0];
  for (const [time, a, b] of cursorKeys.slice(1)) {
    if (t < time) {
      const k = beat(t, at, time - at);
      u = mix(u, a, k);
      v = mix(v, b, k) + Math.sin(k * Math.PI) * (a - u) * 0.15;
      break;
    }
    at = time;
    u = a;
    v = b;
  }
  layer(beat(t, 2.58, 0.35) * (1 - beat(t, 11.86, 0.5)), () =>
    pointer(
      t,
      Math.min(1810, Math.max(90, x + u * scale)),
      Math.min(970, Math.max(70, y + v * scale)),
    ),
  );
}
function frame(t) {
  background(t);
  const enter = beat(t, 2.03, 0.75),
    exit = beat(t, 12.4, 0.76);
  layer(1 - enter, () => {
    c.translate(0, -590 * enter);
    intro(t);
  });
  layer(1 - exit, () => {
    c.translate(0, (1 - enter) * 1120 - exit * 1130);
    workspace(t);
  });
  layer(exit, () => {
    c.translate(0, 200 * (1 - exit));
    wordmark(960, 498, 1.69);
    layer(beat(t, 12.97, 0.43), () =>
      text("One workspace. Every role.", 960, 624, 57, ink, "center", 400),
    );
    layer(beat(t, 13.31, 0.39), () => {
      box(716, 717, 488, 94, 47, ink);
      text("branchet.vercel.app", 960, 778, 43, cream);
    });
  });
  return canvas.toDataURL("image/jpeg", 0.96).split(",")[1];
}
