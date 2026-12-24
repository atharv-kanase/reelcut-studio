const fps = 30;
let endFrame = 542,
  black = 420,
  finale = 468;
let starts = [0, 197, 275, 281, 294, 303, 358, 366, 380, 387, 393, 400, 468];
let stops = [...starts.slice(1, 12), black, endFrame];
let shotNames = [
  "Opening close-up",
  "Wide reveal",
  "Sunset detail",
  "On the ridge",
  "Neon street",
  "City in motion",
  "Skyline",
  "Open air",
  "The forest",
  "On the road",
  "Looking back",
  "Last light",
  "Final wide shot",
];
let cueList = [
  [0, 68, "sub", "what’s the opposite of giving up?"],
  [68, 197, "sub", "deciding, all at once, to start"],
  [197, 275, "hero", "LIVING."],
  [258, 303, "sub", "and rescue your life"],
  [303, 358, "sub", "from meaninglessness"],
  [380, 420, "sub", "the way of victory"],
  [430, 449, "card", "Never forget"],
  [449, 468, "card", "you’re born to"],
  [468, 530, "win", "WIN"],
];
const cap = (v, a, b) => Math.max(a, Math.min(b, v));
const indexFor = (f) =>
  f >= black && f < finale ? -1 : starts.findLastIndex((s) => s <= f);
const len = (i) => stops[i] - starts[i];
function shotFrame(f, i) {
  const step = typeof effects === "undefined" ? null : applied(i)?.step;
  const t = Math.max(0, f - starts[i]);
  return step && t >= step.offset
    ? step.offset + Math.floor((t - step.offset) / step.every) * step.every
    : t;
}
const sourceTime = (m, f, i) =>
  Math.max(
    0,
    Math.min(m.start + shotFrame(f, i) / fps, Math.max(0, m.duration - 0.035)),
  );
function cropFrame(m, f, i, w, h, plain = false) {
  const t = cap((f - starts[i]) / len(i), 0, 1);
  const { fx, path } = plain ? {} : applied(i);
  const motion = path ? framing(path, f - starts[i], w, h) : null;
  const z =
    m.zoom *
    (motion?.z ?? 1) *
    (fx === "push" ? 1 + 0.17 * t : fx === "pull" ? 1 + 0.17 * (1 - t) : 1);
  const s = Math.max(w / m.w, h / m.h) * z;
  const a = m.w * s,
    b = m.h * s;
  const safeW = w * (motion?.z ?? 1),
    safeH = h * (motion?.z ?? 1);
  return {
    x: (w - safeW) / 2 + (safeW - a) * m.x,
    y: (h - safeH) / 2 + (safeH - b) * m.y,
    w: a,
    h: b,
    motion,
  };
}
function overlayAt(i, f) {
  const m = applied(i),
    d = f - starts[i];
  if (!m || (m.fx !== "fade" && m.fx !== "flash")) return 0;
  if (m.lightKeys) return interpolateKeys(m.lightKeys, d)[1];
  if (m.fx === "flash") return d < 0 ? 0 : cap(0.8 - d / 6, 0, 1);
  const n = Math.max(1, Math.min(8, Math.floor(len(d < 0 ? i - 1 : i) / 2)));
  return cap(1 - Math.abs(d) / n, 0, 1);
}
function frameArt(c, f, decoded = null) {
  const { x, y, w, h, radius, color } = pictureRect(c.canvas);
  c.save();
  c.fillStyle = color;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.translate(x, y);
  c.beginPath();
  if (radius && c.roundRect) c.roundRect(0, 0, w, h, radius);
  else c.rect(0, 0, w, h);
  c.clip();
  drawPicture(c, f, w, h, decoded);
  c.restore();
}
function drawPicture(c, f, W, H, decoded) {
  const i = indexFor(f),
    port = H > W;
  c.fillStyle = "#040206";
  c.fillRect(0, 0, W, H);
  if (
    $("layout").value === "source" &&
    sourceFrame?.lastBlack &&
    f === endFrame - 1
  )
    return;
  if (i >= 0) {
    let m = media[i],
      r = cropFrame(m, starts[i] + shotFrame(f, i), i, W, H);
    c.save();
    if (r.motion) {
      c.translate(W / 2 + r.motion.x, H / 2 + r.motion.y);
      c.rotate(r.motion.r);
      c.translate(-W / 2, -H / 2);
    }
    if (decoded) c.drawImage(decoded, r.x, r.y, r.w, r.h);
    else if (m.el && (!m.video || m.el.readyState >= 2)) {
      c.drawImage(m.el, r.x, r.y, r.w, r.h);
    } else if (m.poster) c.drawImage(m.poster, 0, 0, W, H);
    c.restore();
    if (applied(i).mono) {
      c.save();
      c.globalCompositeOperation = "saturation";
      c.fillStyle = "#888";
      c.fillRect(0, 0, W, H);
      c.restore();
    }
    const head = overlayAt(i, f),
      tail = stops[i] === starts[i + 1] ? overlayAt(i + 1, f) : 0;
    const edges = applied(i).edges;
    const edge = edges ? interpolateKeys(edges, f - starts[i])[1] : 0;
    if (head > 0 || tail > 0 || edge > 0) {
      c.save();
      c.globalAlpha = Math.max(head, tail, edge);
      c.fillStyle =
        edge < c.globalAlpha && applied(tail > head ? i + 1 : i).fx === "flash"
          ? "#fff"
          : "#000";
      c.fillRect(0, 0, W, H);
      c.restore();
    }
  }
  for (let n = 0; n < cueList.length; n++) {
    const [a, b, k] = cueList[n],
      s = words[n].trim();
    if (!s || f < a || f >= b || (!options.subs && k === "sub")) continue;
    if (drawLettering(c, cueList[n], s, f, W, H)) continue;
    c.save();
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    const center = W * 0.5;
    if (k === "sub") {
      const fs = W * (port ? 0.053 : 0.038);
      c.font =
        "500 " + fs + 'px "Arial Narrow","Roboto Condensed",Arial,sans-serif';
      const max = W * (port ? 0.81 : 0.91),
        lines = [s];
      if (c.measureText(s).width > max * 1.07 && s.includes(" ")) {
        let cut = s
          .split(" ")
          .map((_, i, arr) => arr.slice(0, i).join(" ").length)
          .filter(Boolean)
          .sort(
            (a, b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2),
          )[0];
        if (cut) lines.splice(0, 1, s.slice(0, cut), s.slice(cut + 1));
      }
      const y = H * (port ? 0.768 : 0.862);
      lines.forEach((str, j) => {
        let cy = y + (j - lines.length + 1) * fs * 1.23;
        let width = Math.min(c.measureText(str).width, max);
        c.fillStyle = "rgba(1,1,3,.93)";
        c.shadowColor = "#000b";
        c.shadowBlur = fs * 0.2;
        c.fillRect(
          center - width / 2 - fs * 0.25,
          cy - fs * 0.61,
          width + fs * 0.5,
          fs * 1.22,
        );
        c.shadowBlur = 0;
        c.fillStyle = "#fffaf4";
        c.fillText(str, center, cy + fs * 0.33, max);
      });
    } else if (k === "card") {
      let fs = W * (port ? 0.04 : 0.021);
      c.font = "italic " + fs + "px Arial,sans-serif";
      c.fillStyle = "#fffafa";
      c.translate(center, H * 0.5);
      c.scale(1.24, 1);
      c.fillText(s, 0, fs * 0.32, W * 0.68);
    } else {
      let win = k === "win",
        fs = W * (port ? 0.145 : 0.105) * Math.min(1, 10 / s.length);
      let y = H * (win ? 0.588 : 0.293);
      c.font = "900 " + fs + 'px "Arial Black",Arial,sans-serif';
      const metrics = c.measureText(s),
        width = Math.min(
          W * (port ? 0.88 : 0.91),
          metrics.width * 1.55,
          fs * (win ? 3.1 : 5.3) * Math.max(0.5, s.length / (win ? 3 : 7)),
        );
      const textH =
        (metrics.actualBoundingBoxAscent || fs * 0.74) +
        (metrics.actualBoundingBoxDescent || 0);
      c.translate(center, y);
      c.scale(width / metrics.width, (fs * 0.74) / textH);
      c.fillStyle = win ? "#ffecd9" : "#f7f6eb";
      c.strokeStyle = c.fillStyle;
      c.lineJoin = "round";
      c.lineWidth = fs * 0.028;
      c.globalAlpha = win
        ? cap((b - f) / Math.min(31, b - a), 0, 1) * 0.96
        : 0.94;
      c.filter = "blur(" + W * 0.0025 + "px)";
      c.shadowColor = win ? "#ffe4c9af" : "#fffbe9ad";
      c.shadowBlur = W * 0.007;
      const ty =
        ((metrics.actualBoundingBoxAscent || fs * 0.74) -
          (metrics.actualBoundingBoxDescent || 0)) /
        2;
      c.strokeText(s, 0, ty);
      c.fillText(s, 0, ty);
    }
    c.restore();
  }
}
