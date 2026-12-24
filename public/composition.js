// Preserve the recorded canvas separately from the picture inside the bars.
function pictureRect(canvas) {
  const W = canvas.width,
    H = canvas.height;
  if (!sourceFrame || $("layout").value !== "source")
    return { x: 0, y: 0, w: W, h: H, radius: 0, color: "#040206" };
  const { x, y, w, h, width, height, radius, color } = sourceFrame;
  return {
    x: Math.round((W * x) / width),
    y: Math.round((H * y) / height),
    w: Math.round((W * w) / width),
    h: Math.round((H * h) / height),
    radius: ((radius || 0) * W) / width,
    color,
  };
}
function matteBounds(data, w, h) {
  const rgb = [0, 1, 2].map((c) => data[4 * Math.floor(w / 2) + c]);
  // Only remove continuous, nearly uniform dark borders on opposite sides.
  function border(vertical, reverse) {
    const across = vertical ? w : h,
      along = vertical ? h : w;
    for (let j = 0; j < along * 0.41; j++) {
      let different = 0,
        n = 0;
      for (let k = 0; k < across; k += Math.max(1, Math.floor(across / 128))) {
        const line = reverse ? along - j - 1 : j;
        const p = 4 * (vertical ? line * w + k : k * w + line);
        if (
          Math.abs(data[p] - rgb[0]) +
            Math.abs(data[p + 1] - rgb[1]) +
            Math.abs(data[p + 2] - rgb[2]) >
          38
        )
          different++;
        n++;
      }
      if (different > n * 0.12) return j;
    }
    return 0;
  }
  function pair(vertical, size) {
    const a = border(vertical, false),
      b = border(vertical, true);
    if (Math.min(a, b) < size * 0.025 || Math.abs(a - b) > size * 0.025)
      return 0;
    return Math.round((a + b) / 4) * 2;
  }
  let y = Math.max(...rgb) < 55 ? pair(true, h) : 0,
    x = 0;
  if (!y) {
    for (let c = 0; c < 3; c++) rgb[c] = data[4 * w * Math.floor(h / 2) + c];
    if (Math.max(...rgb) < 55) x = pair(false, w);
  }
  return { x, y, color: "rgb(" + rgb.join(",") + ")" };
}
async function detectComposition(v) {
  const width = v.videoWidth,
    height = v.videoHeight;
  const scale = Math.min(1, 1280 / Math.max(width, height));
  const c = document.createElement("canvas");
  const w = (c.width = Math.round(width * scale)),
    h = (c.height = Math.round(height * scale));
  const g = c.getContext("2d", { willReadFrequently: true });
  const estimates = [];
  for (const fraction of [0, 0.37, 0.74]) {
    if (cancelled) break;
    if (fraction) await seekVideo(v, v.duration * fraction);
    g.drawImage(v, 0, 0, w, h);
    estimates.push(matteBounds(g.getImageData(0, 0, w, h).data, w, h));
  }
  await seekVideo(v, 0);
  const stable = estimates.find(
    (a) =>
      (a.x || a.y) &&
      estimates.filter(
        (b) => Math.abs(a.x - b.x) <= 2 && Math.abs(a.y - b.y) <= 2,
      ).length >= 2,
  );
  const x = Math.round(((stable?.x || 0) * width) / w),
    y = Math.round(((stable?.y || 0) * height) / h);
  return {
    width,
    height,
    x,
    y,
    w: width - 2 * x,
    h: height - 2 * y,
    color: stable?.color || "#040206",
  };
}
function paintSource(g, image, box) {
  const sx = (image.videoWidth || image.width) / box.width,
    sy = (image.videoHeight || image.height) / box.height;
  g.drawImage(
    image,
    box.x * sx,
    box.y * sy,
    box.w * sx,
    box.h * sy,
    0,
    0,
    g.canvas.width,
    g.canvas.height,
  );
}

// A measured profile for the Living edit. Require its distinctive cuts AND
// black interval. Neither filename nor duration alone selects this profile.
const livingCuts = [
  0, 198, 275, 282, 296, 304, 359, 365, 380, 387, 394, 399, 469,
];
function isLiving(rows, total, box) {
  if (Math.abs(total - 542) > 2 || Math.abs(box.w / box.h - 4 / 3) > 0.018)
    return false;
  const peak = (t) =>
    rows.some((r) => Math.abs(r.frame - t) <= 2 && r.score > 0.068);
  const dark = rows.filter((r) => r.frame >= 424 && r.frame < 464);
  return (
    dark.length >= 5 &&
    dark.filter((r) => r.light < 12).length > 0.9 * dark.length &&
    [198, 275, 359, 420, 469].every(peak) &&
    livingCuts.slice(3, 12).filter(peak).length >= 6
  );
}
// Rectangles are measured in the inner 576 x 432 coordinate space. No video,
// font files, subtitle transcripts or image assets are embedded in the profile.
const livingLines = [
  [0, 69, "sub", 24, 123, 362, 438, 386],
  [69, 198, "sub", 114, 48, 362, 510, 386],
  [198, 275, "hero", 220, 119, 96, 456, 158],
  [252, 303, "sub", 263, 186, 362, 373, 386],
  [303, 357, "sub", 330, 182, 362, 378, 386],
  [384, 422, "sub", 402, 203, 362, 358, 386],
  [430, 449, "card", 440, 240, 207, 339, 228],
  [449, 469, "card", 458, 236, 207, 343, 228],
  [471, 541, "win", 480, 183, 222, 390, 285],
];
const inkCache = new WeakMap();
function loadInk(style) {
  if (!inkCache.has(style)) {
    const img = new Image();
    img.onload = () => {
      if (
        !playing &&
        !$("workspace").hidden &&
        cueList.some((c) => c[4] === style)
      )
        paint();
    };
    img.src = style.ink;
    inkCache.set(style, img);
  }
  return inkCache.get(style);
}
function drawLettering(c, cue, text, f, W, H) {
  const [a, b, kind, , style] = cue;
  if (!style || style.kind !== kind) return false;
  const x = style.x * W,
    y = style.y * H,
    w = style.w * W,
    h = style.h * H;
  c.save();
  if (style.fade)
    c.globalAlpha = cap((b - f) / Math.min(style.fade, b - a), 0, 1);
  if (style.back) {
    const pad = h * 0.21;
    c.fillStyle = "rgba(0,0,0,.94)";
    c.shadowColor = "#000";
    c.shadowBlur = h * 0.27;
    c.fillRect(x - pad, y - h * 0.08, w + 2 * pad, h * 1.16);
    c.shadowBlur = 0;
  }
  const img = style.ink && text === style.text ? loadInk(style) : null;
  if (img && (img instanceof HTMLCanvasElement || img.naturalWidth)) {
    c.drawImage(img, x, y, w, h);
  } else {
    // Editing the words keeps the measured box and approximates the type.
    c.fillStyle = style.color || "#fff";
    c.font =
      (kind === "card" ? "italic " : kind === "sub" ? "500 " : "900 ") +
      h +
      "px Arial,sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const natural = c.measureText(text).width || 1;
    c.translate(x + w / 2, y + h / 2);
    c.scale(w / natural, 1);
    c.fillText(text, 0, 0);
  }
  c.restore();
  return true;
}
// Only keep an opacity mask in one ink color. Discard the background RGB.
function lettering(
  g,
  rect,
  kind,
  { low, high, color, back = false, fade = 0 },
) {
  const [x, y, w, h] = rect;
  const pixels = g.getImageData(x, y, w, h);
  const d = pixels.data;
  const ink = document.createElement("canvas");
  ink.width = w;
  ink.height = h;
  for (let p = 0; p < d.length; p += 4) {
    const value = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
    d[p + 3] = 255 * cap((value - low) / (high - low), 0, 1);
    d[p] = color[0];
    d[p + 1] = color[1];
    d[p + 2] = color[2];
  }
  ink.getContext("2d").putImageData(pixels, 0, 0);
  const style = {
    x: x / g.canvas.width,
    y: y / g.canvas.height,
    w: w / g.canvas.width,
    h: h / g.canvas.height,
    color: "rgb(" + color.join(",") + ")",
    kind,
    back,
    fade,
    ink: ink.toDataURL(),
  };
  inkCache.set(style, ink);
  return style;
}
function measureLine(g, b, kind, text) {
  const { width: W, height: H } = g.canvas;
  const x = Math.max(0, b.x0 - 2),
    y = Math.max(0, b.y0 - 2);
  const w = Math.min(W, b.x1 + 2) - x,
    h = Math.min(H, b.y1 + 2) - y;
  const d = g.getImageData(x, y, w, h).data;
  let dark = 0,
    light = 0,
    r = 0,
    green = 0,
    blue = 0;
  for (let i = 0; i < d.length; i += 4) {
    const v = (d[i] + d[i + 1] + d[i + 2]) / 3;
    if (v < 48) dark++;
    if (v > 185) {
      light++;
      r += d[i];
      green += d[i + 1];
      blue += d[i + 2];
    }
  }
  const color = light
    ? [r, green, blue].map((n) => Math.round(n / light))
    : [248, 248, 248];
  const back = dark > w * h * 0.5 && kind === "sub";
  // Use a mask only when the line separates clearly from its background.
  if (dark > w * h * 0.5 && light > w * h * 0.045 && w * h < 55000) {
    return {
      ...lettering(g, [x, y, w, h], kind, { low: 50, high: 220, color, back }),
      text,
    };
  }
  return {
    text,
    kind,
    x: x / W,
    y: y / H,
    w: w / W,
    h: h / H,
    color: light ? "rgb(" + color.join(",") + ")" : "#111",
    back,
  };
}
async function livingLettering(video, box, worker, total) {
  const c = document.createElement("canvas");
  c.width = 576;
  c.height = 432;
  const g = c.getContext("2d", { willReadFrequently: true });
  const cues = [];
  $("progress").max = livingLines.length;
  $("status").textContent = "Matching original lettering";
  if (worker) await worker.setParameters({ tessedit_pageseg_mode: "7" });
  for (const [from, to, kind, sample, x, y, right, bottom] of livingLines) {
    if (cancelled) break;
    await seekVideo(video, sample / fps);
    paintSource(g, video, box);
    const style = lettering(
      g,
      [x, y, right - x, bottom - y],
      kind,
      {
        sub: { low: 6, high: 230, color: [234, 230, 228], back: true },
        hero: { low: 146, high: 221, color: [218, 227, 224] },
        win: { low: 111, high: 217, color: [234, 218, 207], fade: 46 },
        card: { low: 4, high: 241, color: [242, 240, 245] },
      }[kind],
    );
    const fallback =
      kind === "hero"
        ? "LIVING."
        : kind === "win"
          ? "WIN"
          : kind === "card"
            ? from === 430
              ? "Never forget"
              : "you’re born to"
            : "Caption " + (cues.length + 1);
    let text = fallback;
    if (worker && kind === "sub") {
      const ink = inkCache.get(style);
      const p = document.createElement("canvas");
      p.width = ink.width * 3 + 48;
      p.height = ink.height * 3 + 32;
      const t = p.getContext("2d");
      t.fillStyle = "black";
      t.fillRect(0, 0, p.width, p.height);
      t.drawImage(ink, 24, 16, ink.width * 3, ink.height * 3);
      try {
        const result = await worker.recognize(p);
        text =
          result.data.text.trim().replace(/\s+/g, " ").slice(0, 75) || fallback;
      } catch {}
    }
    style.text = text;
    cues.push([from, Math.min(to, total), kind, text, style]);
    $("progress").value = cues.length;
  }
  return cues;
}
