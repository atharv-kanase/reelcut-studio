// The tracker keeps small grayscale samples only during analysis.
// Fit the motion shared by textured regions, ignoring local subject movement.
const gridW = 80,
  gridH = 72;
function sampleMotion(pixels) {
  const plane = new Uint8Array(gridW * gridH);
  let color = 0,
    power = 0,
    light = 0;
  for (let j = 0; j < plane.length; j++) {
    const i = j * 4,
      r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    const v = (r * 77 + g * 150 + b * 29) >> 8;
    plane[j] = v;
    power += v * v;
    light += v;
    color += Math.max(r, g, b) - Math.min(r, g, b);
  }
  const count = plane.length;
  return {
    plane,
    mono: color / count < 4 && power / count - (light / count) ** 2 > 220,
  };
}
// Normalized correlation makes the displacement estimate less sensitive to fades.
function matchPatch(a, b, x, y) {
  const center = y * gridW + x;
  let sum = 0,
    sq = 0;
  for (let j = -3; j <= 3; j++)
    for (let i = -3; i <= 3; i++) {
      const n = a[center + j * gridW + i];
      sum += n;
      sq += n * n;
    }
  const variance = sq - (sum * sum) / 49;
  if (variance < 49 * 9 * 9) return;
  function corr(dx, dy) {
    let product = 0,
      s = 0,
      ss = 0;
    for (let j = -3; j <= 3; j++) {
      let k = center + j * gridW - 3,
        l = k + dy * gridW + dx;
      for (let i = 0; i < 7; i++) {
        const v = b[l++];
        product += v * a[k++];
        s += v;
        ss += v * v;
      }
    }
    const den = ss - (s * s) / 49;
    return den > 49 * 9
      ? (product - (sum * s) / 49) / Math.sqrt(variance * den)
      : 0;
  }
  let mx = 0,
    my = 0,
    best = corr(0, 0);
  if (best > 0.9996) return [0, 0];
  for (let j = -6; j <= 6; j++)
    for (let i = -6; i <= 6; i++) {
      const score = corr(i, j) - 0.00055 * (i * i + j * j);
      if (score > best) {
        mx = i;
        my = j;
        best = score;
      }
    }
  if (best < 0.79) return;
  const c = corr(mx, my);
  const sub = (l, r) =>
    cap((0.5 * (r - l)) / Math.max(0.001, 2 * c - l - r), -0.5, 0.5);
  return [
    mx + sub(corr(mx - 1, my), corr(mx + 1, my)),
    my + sub(corr(mx, my - 1), corr(mx, my + 1)),
  ];
}
function cameraStep(a, b, aspect) {
  const unit = gridW / aspect / gridH,
    points = [];
  for (let y = 11; y <= 61; y += 12)
    for (let x = 12; x <= 68; x += 14) {
      const d = matchPatch(a, b, x, y);
      if (d) points.push([x - 39.5, (y - 35.5) * unit, d[0], d[1] * unit]);
    }
  const initial = points.length;
  let good = points,
    fit;
  for (const tolerance of [1.85, 1.05, 0.75]) {
    if (good.length < Math.max(7, initial * 0.57)) return;
    let x = 0,
      y = 0,
      u = 0,
      v = 0;
    for (const p of good) {
      x += p[0];
      y += p[1];
      u += p[2];
      v += p[3];
    }
    x /= good.length;
    y /= good.length;
    u /= good.length;
    v /= good.length;
    let den = 0,
      s = 0,
      r = 0;
    for (const p of good) {
      const dx = p[0] - x,
        dy = p[1] - y;
      den += dx * dx + dy * dy;
      s += dx * (p[2] - u) + dy * (p[3] - v);
      r += dx * (p[3] - v) - dy * (p[2] - u);
    }
    s /= den;
    r /= den;
    const tx = u - s * x + r * y,
      ty = v - s * y - r * x;
    fit = [
      Math.hypot(1 + s, r),
      tx / gridW,
      ty / (gridH * unit),
      Math.atan2(r, 1 + s),
    ];
    good = good.filter(
      ([a, b, c, d]) =>
        Math.hypot(c - tx - s * a + r * b, (d - ty - s * b - r * a) / unit) <
        tolerance,
    );
  }
  if (
    good.length >= Math.max(7, initial * 0.55) &&
    Math.abs(fit[0] - 1) < 0.17 &&
    Math.abs(fit[3]) < 0.15
  )
    return fit;
}
function motionPath(rows, first, aspect) {
  const frames = rows.filter((r) => r.plane && r.light > 16 && r.light < 239);
  if (frames.length < 3) return;
  const path = [[0, 1, 0, 0, 0]];
  let z = 1,
    x = 0,
    y = 0,
    r = 0,
    accepted = 0;
  for (let i = 1; i < frames.length; i++) {
    const prev = frames[i - 1],
      cur = frames[i];
    const step =
      cur.frame - prev.frame <= 8 && cameraStep(prev.plane, cur.plane, aspect);
    if (step) {
      const [scale, dx, dy, angle] = step;
      z = cap(z * scale, 0.62, 1.65);
      x = cap(x + dx, -0.22, 0.22);
      y = cap(y + dy, -0.22, 0.22);
      r = cap(r + angle, -0.19, 0.19);
      accepted++;
    }
    path.push([cur.frame - first, z, x, y, r]);
  }
  if (accepted < (frames.length - 1) * 0.42) return;
  // Reserve enough crop for both directions, including zoom-out and rotation.
  const range = (i) => {
    const v = path.map((p) => p[i]);
    return [Math.min(...v), Math.max(...v)];
  };
  const [lo, hi] = range(1),
    [xl, xh] = range(2),
    [yl, yh] = range(3),
    [rl, rh] = range(4);
  const zoom = hi - lo > 0.046,
    panX = xh - xl > 0.026,
    panY = yh - yl > 0.026,
    tilt = rh - rl > 0.035;
  if (!zoom && !panX && !panY && !tilt) return;
  const label = [];
  if (zoom)
    label.push(
      Math.abs(z - 1) < 0.04 ? "Zoom" : z > 1 ? "Zoom in" : "Zoom out",
    );
  if (panX || panY) label.push("Pan");
  if (tilt) label.push("Rotation");
  const keys = path.map(([t, s, u, v, a]) =>
    [
      t,
      zoom ? s / lo : 1,
      panX ? u - (xl + xh) / 2 : 0,
      panY ? v - (yl + yh) / 2 : 0,
      tilt ? a - (rl + rh) / 2 : 0,
    ].map((n) => Math.round(n * 10000) / 10000),
  );
  return {
    keys,
    label: label.join(" + "),
    padX: panX ? xh - xl : 0,
    padY: panY ? yh - yl : 0,
    angle: tilt ? Math.max(Math.abs(rl), Math.abs(rh)) : 0,
  };
}
function interpolateKeys(keys, t) {
  const i = keys.findIndex((p) => p[0] >= t);
  if (i < 0) return keys.at(-1);
  if (!i) return keys[0];
  const a = keys[i - 1],
    b = keys[i],
    q = cap((t - a[0]) / (b[0] - a[0]), 0, 1);
  return a.map((x, j) => x + (b[j] - x) * q);
}
function framing(path, t, w, h) {
  const [, z, x, y, r] = interpolateKeys(path.keys, t);
  const s = Math.sin(path.angle);
  // Center the path in the crop, then offset it to follow the original motion.
  const X = 1 + path.padX,
    Y = 1 + path.padY;
  const cover = Math.max(X + (s * Y * h) / w, Y + (s * X * w) / h);
  return { z: z * cover, x: x * w, y: y * h, r };
}
function edgeFade(segment, reverse) {
  const rows = reverse ? segment.slice(-25).reverse() : segment.slice(0, 25);
  if (!rows.length || rows[0].light > 15) return [];
  let k = 0;
  while (k + 1 < rows.length && rows[k + 1].light >= rows[k].light + 2) k++;
  if (k < 3 || rows[k].light < 45) return [];
  const keys = rows
    .slice(0, k + 1)
    .map((r) => [r.frame - segment[0].frame, 1 - r.light / rows[k].light]);
  return reverse ? keys.reverse() : keys;
}
async function detectMatches(rows, cuts, total, black, aspect) {
  const matches = [];
  for (const [i, { frame, fx, lightKeys }] of cuts.entries()) {
    let stop = cuts[i + 1]?.frame ?? total;
    if (frame < black) stop = Math.min(stop, black);
    const segment = rows.filter((r) => r.frame >= frame && r.frame < stop);
    const usable = segment.filter((r) => r.light > 18 && r.light < 235);
    const mono =
      usable.length >= 3 &&
      usable.filter((r) => r.mono).length > usable.length * 0.82;
    const path = motionPath(segment, frame, aspect);
    const edges = [
      ...(i === 0 ? edgeFade(segment, false) : []),
      ...(stop === total ? edgeFade(segment, true) : []),
    ];
    matches.push({
      fx,
      lightKeys,
      mono,
      path,
      edges: edges.length ? edges : undefined,
    });
    $("progress").value = i + 1;
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (cancelled) break;
  }
  return matches;
}
function effectName(m) {
  const names = {
    flash: "Flash",
    fade: "Fade",
    push: "Zoom in",
    pull: "Zoom out",
  };
  return (
    [
      names[m.fx] ?? (m.edges ? "Fade" : ""),
      m.path?.label,
      m.step ? "Stepped motion" : "",
      m.mono ? "Black & white" : "",
    ]
      .filter(Boolean)
      .join(" · ") || "Hard cut"
  );
}
function applied(i) {
  return effects[i] === "template" ? matches[i] : { fx: effects[i] };
}
