// Camera keys are [time, zoom, focal x, focal y] in the workspace's 1440x810 coordinates.
function point(t, keys) {
  let prev = keys[0];
  for (const next of keys.slice(1)) {
    if (t <= next[0])
      return prev
        .slice(1)
        .map((v, i) =>
          mix(v, next[i + 1], beat(t, prev[0], next[0] - prev[0])),
        );
    prev = next;
  }
  return prev.slice(1);
}
const wide = [1.16, 720, 405];
const left = [2.56, 337, 201];
const dock = [2.24, 720, 608];
function card(x, y, w, h, r, color) {
  c.save();
  c.shadowColor = "#102e2530";
  c.shadowBlur = 40;
  c.shadowOffsetY = 14;
  box(x, y, w, h, r, color);
  c.restore();
}
function screen(t, id, keys, marks = () => {}) {
  const [z, u, v] = point(t, keys);
  const x = 960 - z * u,
    y = 540 - z * v;
  c.save();
  c.translate(x, y);
  c.scale(z, z);
  card(-4, -4, 1448, 818, 26, cream);
  c.beginPath();
  c.roundRect(0, 0, 1440, 810, 24);
  c.clip();
  c.imageSmoothingQuality = "low";
  c.drawImage(images[id], 0, 0, 1440, 810);
  marks();
  c.restore();
  return (a, b) => [x + z * a, y + z * b];
}
function mouse(t, map, steps, clicks) {
  const [a, b] = point(t, steps);
  const [x, y] = map(a, b);
  const last = Math.max(...clicks.filter((v) => v <= t));
  const alpha =
    beat(t, steps[0][0], 0.2) * (1 - beat(t, steps.at(-1)[0] - 0.24, 0.24));
  layer(alpha, () => pointer(4 + Math.min(0.49, t - last), x, y));
}
function note(label, t, start, end, y = 951) {
  const f = beat(t, start, 0.27) * (1 - beat(t, end - 0.24, 0.24));
  layer(f, () => {
    c.translate(960, y + (1 - f) * 32);
    text("", 0, 0, 38);
    const w = c.measureText(label).width + 117;
    card(-w / 2, -46, w, 92, 46, ink);
    dot(-w / 2 + 44, 0, 10, lime);
    text(label, 16, 13, 38, cream);
  });
}
function mark(x, y, w, h, p) {
  c.save();
  c.globalCompositeOperation = "multiply";
  box(x, y, w * p, h, 4, "#cff797");
  c.restore();
}
function opener(t) {
  const collapse = beat(t, 3.28, 0.74);
  const files = [
    "Resume.pdf",
    "Resume_final.pdf",
    "Resume_final_v2.pdf",
    "Resume_final_REAL.pdf",
  ];
  layer(1 - collapse, () => {
    text("Which one did I send?", 960, 206 - 120 * collapse, 103);
    files.forEach((s, i) => {
      const k = beat(t, 0.15 + i * 0.58, 0.49);
      layer(k, () => {
        c.translate(
          960 + (i - 1.5) * 117 * (1 - collapse),
          mix(338 + i * 121, 510, collapse) + 105 * (1 - k),
        );
        c.rotate((i % 2 === 1 ? 0.038 : -0.045) * (1 - collapse));
        c.scale(1 - 0.8 * collapse, 1 - 0.8 * collapse);
        card(-397, -75, 794, 150, 32, i === 3 ? ink : cream);
        box(-344, -45, 74, 90, 10, i === 3 ? lime : ink);
        text("PDF", -307, 8, 25, i === 3 ? ink : cream);
        text(s, -225, 17, 52, i === 3 ? cream : ink, "left");
      });
    });
  });
  const pop = beat(t, 3.76, 0.63);
  layer(pop, () => {
    wordmark(960, 550, 1.5 + 0.4 * pop);
  });
}
function welcome(t) {
  const home = t < 9;
  const map = screen(
    t,
    home ? "home" : "dashboard",
    home
      ? [
          [6, 1.02, 720, 405],
          [6.75, ...wide],
          [7.7, 1.74, 720, 310],
          [9, 1.83, 720, 305],
        ]
      : [
          [9, ...wide],
          [9.66, 1.31, 720, 405],
          [10.66, 2.15, 401, 357],
          [12, 2.22, 402, 354],
        ],
  );
  if (home)
    mouse(
      t,
      map,
      [
        [7, 1150, 308],
        [8.35, 644, 475],
        [8.99, 644, 475],
      ],
      [8.54],
    );
  else
    mouse(
      t,
      map,
      [
        [9.22, 720, 320],
        [10.92, 195, 522],
        [11.99, 195, 522],
      ],
      [11.67],
    );
}
function editing(t) {
  const id =
    t < 13.5
      ? "early"
      : t < 14.25
        ? "edit" + Math.min(4, Math.floor((t - 13.5) * 7))
        : t < 16
          ? "edited"
          : t < 18.5
            ? "compiled"
            : "saved";
  const map = screen(
    t,
    id,
    [
      [12, ...wide],
      [12.36, ...wide],
      [13.17, 3.26, 376, 311],
      [14.52, 3.26, 376, 311],
      [15.47, 2.16, 1020, 203],
      [16.06, 2.16, 1020, 203],
      [16.74, 2.58, 1049, 223],
      [17.44, 2.58, 1049, 223],
      [18.22, 2.33, 1062, 198],
      [19.12, 2.33, 1062, 198],
      [20, ...wide],
    ],
    () => {
      if (t > 16)
        mark(
          749,
          322,
          367,
          18,
          beat(t, 16.38, 0.56) * (1 - beat(t, 17.48, 0.36)),
        );
    },
  );
  mouse(
    t,
    map,
    [
      [12.06, 291, 209],
      [13.23, 528, 310],
      [13.49, 528, 310],
      [14.26, 569, 329],
      [15.56, 1336, 32],
      [16.14, 1336, 32],
      [17.04, 1122, 333],
      [17.28, 1122, 333],
      [18.35, 1062, 32],
      [19.18, 1062, 32],
    ],
    [13.29, 15.92, 18.5],
  );
  note("Update the number", t, 12.68, 14.82);
  note("Check the PDF", t, 16.18, 17.89);
}
function history(t) {
  const id =
    t < 34.38 ? "role2" : t < 37 ? "history" : t < 41.54 ? "diff" : "restored";
  const map = screen(
    t,
    id,
    [
      [33, ...wide],
      [34, ...dock],
      [34.38, ...dock],
      [35.36, ...left],
      [37, ...left],
      [37.8, 2.77, 345, 239],
      [40.23, 2.77, 345, 239],
      [41.34, 2.55, 350, 289],
      [41.56, 2.55, 350, 289],
      [42.26, ...left],
      [44.4, ...left],
      [45, ...wide],
    ],
    () => {
      // Re-typeset the comparison for legibility at video scale.
      if (id === "diff") {
        box(19, 197, 632, 75, 7, cream);
        for (const [i, s] of [
          "−  Built a trip planner used by 4,200 commuters.",
          "+  Trained a ranking model on 62,000 trips.",
          "+  Improved top-5 recall from 71% to 83%.",
        ].entries()) {
          layer(beat(t, 37 + i * 0.16, 0.32), () => {
            box(26, 199 + i * 24, 616, 23, 5, i ? "#dcf4c6" : "#ffe4da");
            text(s, 38, 216 + i * 24, 16, i ? ink : "#87351c", "left", 400);
          });
        }
      }
      if (t > 42) mark(53, 210, 206, 22, beat(t, 42.25, 0.48));
    },
  );
  mouse(
    t,
    map,
    [
      [33.16, 720, 509],
      [34.28, ...targets.history],
      [34.57, ...targets.history],
      [36.55, ...targets.compare],
      [37.2, ...targets.compare],
      [38.3, 523, 254],
      [39.86, 523, 254],
      [41.32, ...targets.restore],
      [41.92, ...targets.restore],
    ],
    [34.38, 37, 41.54],
  );
  note("Compare two saved versions", t, 35, 37.45);
  note("See exactly what changed", t, 37.91, 40.53);
  note("Restore without losing later edits", t, 42, 44.93);
}
function applyChange(t) {
  const progress = beat(t, 47.4, 1.27);
  const k = beat(t, 45, 0.61);
  layer(k, () => {
    wordmark(960, 132, 0.62);
    text("Take one edit with you.", 960, 264, 91);
    text("Apply a change across variants", 960, 338, 47, ink, "center", 400);
  });
  const labels = ["Backend", "ML Engineer"];
  for (const [i, label] of labels.entries()) {
    const p = beat(t, 45.42 + i * 0.21, 0.52);
    layer(p, () => {
      c.translate(225 + 797 * i, 447 + 80 * (1 - p));
      card(0, 0, 674, 350, 36, cream);
      text(label, 41, 83, 51, ink, "left");
      box(42, 127, 568, 2, 1, "#b6c8ae");
      text(
        i ? "Trained a trip ranking model" : "Reduced route search latency",
        41,
        191,
        36,
        ink,
        "left",
        400,
      );
      if (i === 0 || progress === 1) box(37, 226, 597, 83, 19, lime);
      text(
        i === 0 || progress === 1 ? "4,200 commuters" : "800 commuters",
        63,
        282,
        40,
        ink,
        "left",
      );
    });
  }
  if (progress > 0 && progress < 1)
    layer(1, () => {
      c.translate(
        262 + progress * 797,
        673 - Math.sin(progress * Math.PI) * 72,
      );
      card(0, 0, 597, 83, 19, lime);
      text("4,200 commuters", 26, 56, 40, ink, "left");
    });
  note("The rest stays independent", t, 48.84, 52.78, 918);
  layer(beat(t, 45.75, 0.39), () => {
    box(806, 370, 308, 48, 24, ink);
    text("Available through the API", 960, 402, 23, cream);
  });
}
function library(t) {
  const map = screen(
    t,
    t < 54.32 ? "restored" : "library",
    [
      [53, ...wide],
      [54, ...dock],
      [54.32, ...dock],
      [55.32, ...left],
      [56, ...left],
      [56.93, 3.29, 255, 294],
      [58.9, 3.29, 255, 294],
      [59.94, ...dock],
      [61, ...dock],
    ],
    () => {
      if (t > 56)
        mark(
          36,
          260,
          231,
          24,
          beat(t, 56.65, 0.53) * (1 - beat(t, 58.72, 0.34)),
        );
    },
  );
  mouse(
    t,
    map,
    [
      [53.1, 561, 549],
      [54.2, ...targets.library],
      [54.46, ...targets.library],
      [55.66, 299, 294],
      [58.86, 300, 305],
      [60.48, ...targets.chat],
      [61.1, ...targets.chat],
    ],
    [54.32, 60.72],
  );
  note("Keep experience beyond the page", t, 55.26, 59.2);
}
function assistant(t) {
  const id =
    t < 62
      ? "chat"
      : t < 65.53
        ? "question"
        : t < 68
          ? "answer"
          : t < 71
            ? "review"
            : "search";
  const map = screen(
    t,
    id,
    [
      [61, ...dock],
      [61.78, 2.72, 343, 628],
      [65.57, 2.72, 343, 628],
      [66.33, 2.6, 332, 309],
      [68.04, 2.6, 332, 309],
      [68.64, 2.75, 335, 382],
      [71, 2.75, 335, 382],
      [71.75, 2.13, 402, 219],
      [72.97, ...wide],
    ],
    () => {
      if (t >= 62 && t < 64.42) {
        const p = (t - 62) / 2.42;
        const x = 38 + Math.round(55 * p) * 5.67;
        box(x, 620, 651 - x, 35, 1, "#fff");
        box(x, 624, 1.7, 18, 0, ink);
      }
    },
  );
  mouse(
    t,
    map,
    [
      [61.4, 175, 581],
      [62, 178, 594],
      [64.25, 463, 685],
      [65.25, ...targets.send],
      [65.61, ...targets.send],
      [67.75, ...targets.review],
      [68.15, ...targets.review],
      [69.4, 458, 457],
      [70.76, ...targets.confirm],
      [71.12, ...targets.confirm],
    ],
    [65.53, 68, 71],
  );
  note("Use a detail from the Career Library",t,61.49,65.5,191);
  note("Review the proposed variant", t, 68.23, 70.96,1007);
}
function checks(t) {
  const map = screen(t, t < 76 ? "ats" : t < 77 ? "description" : "match", [
    [73, ...wide],
    [73.73, 2.28, 386, 236],
    [75.59, 2.28, 386, 236],
    [76, 2.42, 371, 224],
    [77, 2.42, 371, 224],
    [77.47, 2.62, 336, 252],
    [78.54, 2.62, 336, 252],
    [79, ...wide],
  ]);
  mouse(
    t,
    map,
    [
      [76, 361, 178],
      [76.85, ...targets.check],
      [77.47, ...targets.check],
    ],
    [77],
  );
  note("Check how the PDF reads", t, 73.63, 75.92);
  note("Compare the job description", t, 77.14, 78.94);
}
function sharing(t) {
  if (t >= 81.95 && t < 83.58) {
    layer(1, () => {
      const p = beat(t, 81.95, 0.59);
      c.translate(960, 1120 - 1100 * p - 85 * beat(t, 82.52, 1));
      card(-437, 0, 874, 1234, 9, cream);
      c.drawImage(images.sheet, -437, 0, 874, 1234);
    });
    note("A read-only PDF", t, 82.11, 83.57);
    return;
  }
  const map = screen(
    t,
    t < 79.54 ? "match" : t < 80.66 || t >= 83.58 ? "links" : "link",
    [
      [79, ...wide],
      [79.54, ...wide],
      [80.22, ...left],
      [80.66, ...left],
      [81.04, 3.2, 720, 405],
      [81.95, 3.2, 720, 405],
      [83.58, 2.61, 337, 194],
      [85, 2.72, 337, 188],
    ],
  );
  mouse(
    t,
    map,
    [
      [79, 1020, 195],
      [79.48, ...targets.share],
      [79.66, ...targets.share],
      [80.58, ...targets.create],
      [80.72, ...targets.create],
      [81.62, 864, 458],
      [82, 864, 458],
    ],
    [79.54, 80.66, 81.74],
  );
  if (t >= 83.58) note("See how often it’s opened", t, 83.55, 85);
}
function closing(t) {
  const k = beat(t, 85, 1);
  layer(k, () => {
    wordmark(960, 534 - 45 * k, 1.82);
  });
  layer(beat(t, 85.72, 0.71), () =>
    text("One workspace. Every role.", 960, 624, 57, ink, "center", 400),
  );
  layer(beat(t, 86.36, 0.62), () => {
    box(716, 717, 488, 94, 47, ink);
    text("branchet.vercel.app", 960, 778, 43, cream);
  });
}
function tourFrame(t) {
  background(7.5 - 7.5 * Math.cos((t * Math.PI) / 15));
  if (t < 6) opener(t);
  else if (t < 12) welcome(t);
  else if (t < 20) editing(t);
  else if (t < 33) {
    const u = t - 20;
    const k = beat(u, 2.03, 0.75);
    layer(1 - k, () => {
      c.translate(0, -590 * k);
      intro(u);
    });
    layer(k, () => {
      c.translate(0, 1120 * (1 - k));
      workspace(u);
    });
  } else if (t < 45) history(t);
  else if (t < 53) applyChange(t);
  else if (t < 61) library(t);
  else if (t < 73) assistant(t);
  else if (t < 79) checks(t);
  else if (t < 85) sharing(t);
  else closing(t);
  for (const cut of [6, 9, 12, 20, 45, 53, 73, 85]) {
    if (Math.abs(t - cut) > 0.31) continue;
    const p = beat(t, cut - 0.31, 0.62);
    c.save();
    c.transform(1, 0, -0.19, 1, 0, 0);
    box(-2560 + p * 4790, 0, 2490, 1080, 0, lime);
    box(-2460 + p * 4790, 0, 2290, 1080, 0, ink);
    c.restore();
  }
  return canvas.toDataURL("image/jpeg", 0.935).split(",")[1];
}

// Cover for the video player and link previews.
function cover(){
  background(8);
  wordmark(960,129,.83);
  text("One resume. Every role.",960,301,112);
  c.save();
  c.translate(213,406);c.scale(1.04,1.04);
  card(-8,-8,1456,826,34,cream);
  c.beginPath();c.roundRect(0,0,1440,810,25);c.clip();
  c.drawImage(images.menu0,0,0,1440,810);c.restore();
  card(596,725,728,126,63,ink);
  dot(665,788,42,lime);
  c.beginPath();c.moveTo(655,767);c.lineTo(688,788);c.lineTo(655,809);c.fillStyle=ink;c.fill();
  text("The Branchet tour",742,805,50,cream,"left");
  text("1:30",1260,804,40,lime,"right",400);
  return canvas.toDataURL("image/jpeg",.96).split(",")[1];
}
