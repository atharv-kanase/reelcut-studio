// Analyze the inner picture. The template can retain isolated lettering,
// timing and geometry, never the full video or a reference audio track.
function signature(pixels) {
  const hist = new Float32Array(64);
  let light = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    hist[
      (pixels[i] >> 6) * 16 + (pixels[i + 1] >> 6) * 4 + (pixels[i + 2] >> 6)
    ]++;
    light += 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
  }
  return { pixels, hist, light: (light * 4) / pixels.length };
}
function measure(a, b) {
  let n = 0,
    j = 0;
  for (let i = 0; i < a.pixels.length; i += 4)
    n +=
      Math.abs(a.pixels[i] - b.pixels[i]) +
      Math.abs(a.pixels[i + 1] - b.pixels[i + 1]) +
      Math.abs(a.pixels[i + 2] - b.pixels[i + 2]);
  for (let i = 0; i < 64; i++) j += Math.abs(a.hist[i] - b.hist[i]);
  let diff = (n * 4) / (a.pixels.length * 3 * 255),
    shift = (j * 2) / a.pixels.length;
  return 0.75 * diff + 0.25 * Math.min(shift, diff * 3);
}
function cutsAt(rows, total, scale) {
  const events = lightTransitions(rows, total);
  let peaks = [...events];
  for (let i = 1; i < rows.length; i++) {
    let { frame, score } = rows[i];
    if (frame < 3 || frame > total - 3) continue;
    let around = rows
      .slice(Math.max(0, i - 5), i + 6)
      .map((r) => r.score)
      .sort((a, b) => a - b);
    let median = around[around.length >> 1];
    let peak = score >= rows[i - 1].score && score > (rows[i + 1]?.score || 0);
    if (
      peak &&
      score > scale * 0.085 + median * 1.8 &&
      !events.some((e) => frame >= e.from && frame <= e.to)
    )
      peaks.push({ frame, score, fx: "cut" });
  }
  let picks = [{ frame: 0, fx: "cut" }];
  for (const k of peaks.sort((a, b) => b.score - a.score)) {
    if (picks.length >= 80) break;
    if (picks.every((q) => Math.abs(q.frame - k.frame) >= 4)) picks.push(k);
  }
  return picks.sort((a, b) => a.frame - b.frame);
}
// Keep both sides of a short brightness pulse as one measured transition.
// A longer black interval remains two cuts so it can become a title card.
function lightTransitions(rows, total) {
  const events = [];
  for (let i = 1; i < rows.length - 1; i++) {
    const white = rows[i].light >= 238;
    if (!white && rows[i].light > 15) continue;
    const level = (j) => (white ? 255 - rows[j].light : rows[j].light);
    const limit = white ? 17 : 15;
    if (level(i - 1) <= limit) continue;
    let j = i;
    while (j + 1 < rows.length && level(j + 1) <= limit) j++;
    if (j + 1 >= rows.length || rows[j + 1].frame - rows[i].frame > 8) continue;
    let a = i,
      b = j;
    while (
      a > 0 &&
      rows[i].frame - rows[a - 1].frame <= 14 &&
      level(a - 1) > level(a) + 2
    )
      a--;
    while (
      b + 1 < rows.length &&
      rows[b + 1].frame - rows[j].frame <= 14 &&
      level(b + 1) > level(b) + 2
    )
      b++;
    if (Math.min(level(a), level(b)) < (white ? 65 : 38)) continue;
    const frame = rows[i].frame;
    if (frame < 3 || frame > total - 3) continue;
    const lightKeys = [];
    for (let k = a; k <= b; k++) {
      const value = level(k) / (k < i ? level(a) : level(b));
      lightKeys.push([
        rows[k].frame - frame,
        Math.round(1000 * Math.max(0, 1 - value)) / 1000,
      ]);
    }
    events.push({
      frame,
      score: 1.1,
      fx: white ? "flash" : "fade",
      from: rows[a].frame + 1,
      to: rows[b].frame,
      lightKeys,
    });
    i = j;
  }
  return events;
}
async function frames(video, total, file, box) {
  const canvas = document.createElement("canvas");
  canvas.width = gridW;
  canvas.height = gridH;
  const g = canvas.getContext("2d", { willReadFrequently: true }),
    rows = [];
  let lastSig,
    lastMotion = -4;
  function read(frame, source = video) {
    if (frame >= total || (rows.length && rows.at(-1).frame >= frame)) return;
    paintSource(g, source, box);
    let sig = signature(g.getImageData(0, 0, gridW, gridH).data);
    const motion = sampleMotion(sig.pixels);
    if (frame - lastMotion >= 3) lastMotion = frame;
    else delete motion.plane;
    rows.push({
      frame,
      ...motion,
      score: lastSig ? measure(lastSig, sig) : 0,
      light: sig.light,
    });
    lastSig = sig;
    $("progress").value = frame;
    $("detail").textContent =
      sec(frame) + " / " + sec(total) + " s · Keep this screen open.";
  }
  if (window.VideoDecoder) {
    try {
      const { scan } = await import("/lib/scan.mjs");
      await scan(
        file,
        Math.ceil((gridW * box.width) / box.w),
        Math.ceil((gridH * box.height) / box.h),
        (seconds, image) => {
          if (cancelled || seconds >= total / fps) return false;
          read(Math.round(seconds * fps), image);
          return true;
        },
      );
      if (cancelled || (rows.length && rows.at(-1).frame >= total - 4))
        return rows;
    } catch {
      // Fall back to native playback for unsupported devices, files and codecs.
    }
    rows.length = 0;
    lastSig = undefined;
    lastMotion = -4;
  }
  read(0);
  if (video.requestVideoFrameCallback) {
    try {
      await new Promise((resolve, reject) => {
        let handle,
          expired = 0,
          timer;
        const done = (error) => {
          video.cancelVideoFrameCallback(handle);
          video.onended = null;
          video.pause();
          clearInterval(timer);
          error ? reject(error) : resolve();
        };
        const cb = (now, meta) => {
          if (cancelled) return done();
          read(Math.round(meta.mediaTime * fps));
          expired = 0;
          handle = video.requestVideoFrameCallback(cb);
        };
        video.onended = () => done();
        handle = video.requestVideoFrameCallback(cb);
        timer = setInterval(() => {
          if (cancelled) done();
          else if (++expired > 5) done(Error("stall"));
        }, 550);
        video.playbackRate = 1;
        video.play().catch(done);
      });
    } catch {}
  }
  for (let k = rows.at(-1).frame + 2; k < total && !cancelled; k += 2) {
    await seekVideo(video, k / fps);
    read(k);
  }
  return rows;
}
async function readWords(video, cuts, total, box, living) {
  const points = [];
  cuts.forEach(({ frame }, i) => {
    const b = cuts[i + 1]?.frame ?? total,
      span = b - frame;
    const n = Math.max(1, Math.ceil(span / 36));
    for (let j = 0; j < n; j++)
      points.push({
        from: frame + Math.round((j * span) / n),
        to: frame + Math.round(((j + 1) * span) / n),
      });
  });
  $("status").textContent = "Finding text";
  $("progress").max = points.length;
  $("progress").value = 0;
  $("detail").textContent = "Starting English text recognition on this device.";
  let worker,
    found = [];
  try {
    const attempt = Tesseract.createWorker("eng", 1, {
      workerPath: location.origin + "/lib/worker.min.js",
      corePath: location.origin + "/lib/tesseract-core-lstm.wasm.js",
      langPath: location.origin + "/lib",
      workerBlobURL: false,
      cacheMethod: "none",
    });
    let timeout;
    try {
      worker = await Promise.race([
        attempt,
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(Error("OCR timeout")), 35000);
        }),
      ]);
    } catch (error) {
      attempt.then((w) => w.terminate()).catch(() => {});
      throw error;
    } finally {
      clearTimeout(timeout);
    }
    if (living) return await livingLettering(video, box, worker, total);
    await worker.setParameters({ tessedit_pageseg_mode: "11" });
    const canvas = document.createElement("canvas"),
      g = canvas.getContext("2d", { willReadFrequently: true });
    const scale = Math.min(940 / box.w, 1120 / box.h);
    canvas.width = Math.round(box.w * scale);
    canvas.height = Math.round(box.h * scale);
    for (let j = 0; j < points.length && !cancelled; j++) {
      let { from, to } = points[j];
      $("detail").textContent =
        "Reading frame " +
        (j + 1) +
        " of " +
        points.length +
        ". Text is an estimate.";
      await seekVideo(video, (from + to) / 60);
      paintSource(g, video, box);
      let r = await worker.recognize(canvas, {}, { text: true, blocks: true });
      let lines = (r.data.blocks || [])
        .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
        .filter(
          (l) =>
            l.confidence >= 56 &&
            l.text.match(/[a-zA-Z0-9]{2}/) &&
            l.bbox.y0 > canvas.height * 0.04 &&
            l.bbox.y1 < canvas.height * 0.97,
        );
      const used = new Set();
      for (let line of lines.sort((a, b) => b.confidence - a.confidence)) {
        let s = line.text.replace(/\s+/g, " ").trim().slice(0, 75),
          y = (line.bbox.y0 + line.bbox.y1) / 2 / canvas.height;
        let kind = y > 0.68 ? "sub" : y < 0.43 ? "hero" : "card";
        const cx = (line.bbox.x0 + line.bbox.x1) / 2 / canvas.width;
        if (
          used.has(kind) ||
          s.length < 3 ||
          Math.abs(cx - 0.5) > 0.22 ||
          line.confidence < 63 ||
          !/[a-zA-Z]{3}/.test(s)
        )
          continue;
        s = s.replace(/(\S.{12,})\s+[^\s]$/, "$1");
        used.add(kind);
        let prior = found.findLast(
          (a) => a[1] === from && a[2] === kind && similarText(a[3], s),
        );
        if (prior) {
          prior[1] = to;
          if (s.length > prior[3].length) prior[3] = s;
        } else
          found.push([from, to, kind, s, measureLine(g, line.bbox, kind, s)]);
      }
      $("progress").value = j + 1;
    }
  } finally {
    if (worker) await worker.terminate();
  }
  return found;
}
$("new").onclick = () => {
  stop();
  $("warning").textContent =
    "Opening a new edit replaces this one. Export first to keep your finished video.";
  $("start").showModal();
};
$("choose").onclick = () => $("reference").click();
$("reference").onchange = async (e) => {
  let file = e.target.files[0];
  e.target.value = "";
  await analyzeReference(file);
};
async function analyzeReference(file) {
  if (!file || !canReplace()) return;
  $("start").close();
  openTask("Detecting cuts and effects");
  let url = URL.createObjectURL(file),
    v;
  try {
    v = await loadVideo(url);
    if (v.duration > 180 || v.duration < 0.35)
      throw Error("Use a clip between 0.35 seconds and 3 minutes.");
    const total = Math.round(v.duration * fps);
    $("progress").max = total;
    const box = await detectComposition(v);
    if (cancelled) return;
    let rows = await frames(v, total, file, box);
    if (cancelled) return;
    const living = isLiving(rows, total, box);
    if (living) {
      // Compression can bleed into the first dark row on either side.
      box.h = Math.round((box.w * 3) / 4);
      box.y = Math.round((box.height - box.h) / 2);
      box.radius = box.w / 36;
      box.lastBlack = rows.at(-1).light < 10;
    }
    let cuts = living
      ? livingCuts.map((frame) => ({ frame, fx: "cut" }))
      : cutsAt(rows, total, +$("sensitivity").value);
    let cues = [],
      warning = "";
    if ($("readText").checked)
      try {
        cues = await readWords(v, cuts, total, box, living);
      } catch {
        if (living && !cancelled)
          cues = await livingLettering(v, box, null, total);
        else
          warning = "Text detection failed. You can still add text manually.";
      }
    if (cancelled) return;
    let card = living ? 420 : total,
      afterCard = living ? 469 : total;
    for (let j = 1; !living && j < cuts.length - 1; j++) {
      const a = cuts[j].frame,
        b = cuts[j + 1].frame;
      const span = rows.filter((r) => r.frame >= a && r.frame < b);
      if (
        b - a >= 9 &&
        span.length &&
        span.filter((r) => r.light < 9).length / span.length > 0.88
      ) {
        card = a;
        afterCard = b;
        cuts.splice(j, 1);
        break;
      }
    }
    $("status").textContent = "Matching effects";
    await loadSamples();
    if (cancelled) return;
    $("progress").max = cuts.length;
    $("progress").value = 0;
    $("detail").textContent = "Tracing motion in each shot.";
    const matches = await detectMatches(rows, cuts, total, card, box.w / box.h);
    if (living) {
      const city = matches[livingCuts.indexOf(304)];
      city.step = { every: 5, offset: 1 };
      city.path = undefined;
    }
    if (cancelled) return;
    applyTemplate({
      name: file.name.replace(/\.[^.]+$/, "").slice(0, 48) || "New edit",
      end: total,
      black: card,
      finale: afterCard,
      layout: "source",
      sourceFrame: box,
      starts: cuts.map((c) => c.frame),
      effects: cuts.map(() => "template"),
      matches,
      cues,
      subs: true,
    });
    if (warning) msg(warning);
    else if (living)
      $("hint").textContent =
        "Living matched · " +
        cues.length +
        " text layers. " +
        $("hint").textContent;
  } catch (e) {
    msg(e.message || "Unable to read this video. Try a shorter MP4.");
  } finally {
    if (v) {
      v.pause();
      v.removeAttribute("src");
      v.load();
    }
    URL.revokeObjectURL(url);
    $("busy").close();
  }
}
function similarText(a, b) {
  const clean = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  a = clean(a);
  b = clean(b);
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 8) return false;
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 0; i < a.length; i++) {
    let next = [i + 1];
    for (let j = 0; j < b.length; j++)
      next.push(
        Math.min(row[j] + Number(a[i] !== b[j]), row[j + 1] + 1, next[j] + 1),
      );
    row = next;
  }
  return row[b.length] <= Math.max(a.length, b.length) * 0.3;
}
