// Use the original camera path, but hold still while each result is being read.
// This lets WebP encode just the moving cursor and captions between pans.
for (const [start, end] of [
  [4, 5],
  [8, 9],
]) {
  keys[end].splice(1, 3, ...keys[start].slice(1));
}
const preview = document.createElement("canvas");
preview.width = 1088;
preview.height = 612;
const ctx = preview.getContext("2d", { alpha: false });
ctx.imageSmoothingQuality = "high";

function readmeFrame(t) {
  background(7.5);
  const visible = beat(t, 2.03, 0.67) * (1 - beat(t, 12.37, 0.63));
  layer(1 - visible, () => {
    c.translate(0, -590 * visible);
    intro(1.6);
  });
  layer(visible, () => {
    c.translate(0, 1120 * (1 - visible));
    workspace(t);
  });
  ctx.drawImage(canvas, 0, 0, preview.width, preview.height);
  return preview.toDataURL("image/png").split(",")[1];
}
