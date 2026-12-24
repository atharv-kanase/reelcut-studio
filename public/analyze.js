// Analyze low-resolution RGB cells and a color distribution. Reference pixels
// are discarded at the end of analysis and never become export media.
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
  let peaks = [];
  for (let i = 1; i < rows.length; i++) {
    let { frame, score } = rows[i];
    if (frame < 3 || frame > total - 3) continue;
    let around = rows
      .slice(Math.max(0, i - 5), i + 6)
      .map((r) => r.score)
      .sort((a, b) => a - b);
    let median = around[around.length >> 1];
    let peak = score >= rows[i - 1].score && score > (rows[i + 1]?.score || 0);
    if (peak && score > scale * 0.085 + median * 1.8)
      peaks.push({ frame, score, fx: "cut" });
    let prior = rows[i - 1].light,
      after = rows[i + 1]?.light ?? 0;
    if (
      rows[i].light < 18 &&
      prior >= 18 &&
      rows.slice(i, i + 14).some((r) => r.light > 35) &&
      rows.slice(Math.max(0, i - 12), i).some((r) => r.light > 40)
    )
      peaks.push({ frame, score: 0.68, fx: "fade" });
    if (rows[i].light > 238 && prior < 180 && after < 180)
      peaks.push({ frame, score: 0.69, fx: "flash" });
  }
  let picks = [{ frame: 0, fx: "cut" }];
  for (const k of peaks.sort((a, b) => b.score - a.score)) {
    if (picks.length >= 80) break;
    if (picks.every((q) => Math.abs(q.frame - k.frame) >= 4)) picks.push(k);
  }
  return picks.sort((a, b) => a.frame - b.frame);
}
function nearestLayout(w, h) {
  return Object.keys(ratios).sort(
    (a, b) =>
      Math.abs(Math.log(w / h / ratios[a])) -
      Math.abs(Math.log(w / h / ratios[b])),
  )[0];
}
async function frames(video, total) {
  const canvas = document.createElement("canvas");
  canvas.width = 40;
  canvas.height = 36;
  const g = canvas.getContext("2d", { willReadFrequently: true }),
    rows = [];
  let lastSig;
  function read(frame) {
    if (rows.length && rows.at(-1).frame >= frame) return;
    g.drawImage(video, 0, 0, 40, 36);
    let sig = signature(g.getImageData(0, 0, 40, 36).data);
    rows.push({
      frame,
      score: lastSig ? measure(lastSig, sig) : 0,
      light: sig.light,
    });
    lastSig = sig;
    $("progress").value = frame;
    $("detail").textContent =
      sec(frame) + " / " + sec(total) + " s · Keep this screen open.";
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
        video.playbackRate = 1.25;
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
async function readWords(video, cuts, total) {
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
    await worker.setParameters({ tessedit_pageseg_mode: "11" });
    const canvas = document.createElement("canvas"),
      g = canvas.getContext("2d", { willReadFrequently: true });
    const scale = Math.min(940 / video.videoWidth, 1120 / video.videoHeight);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    for (let j = 0; j < points.length && !cancelled; j++) {
      let { from, to } = points[j];
      $("detail").textContent =
        "Reading frame " +
        (j + 1) +
        " of " +
        points.length +
        ". Text is an estimate.";
      await seekVideo(video, (from + to) / 60);
      g.drawImage(video, 0, 0, canvas.width, canvas.height);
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
        } else found.push([from, to, kind, s]);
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
  if (!file) return;
  $("start").close();
  openTask("Detecting cuts");
  let url = URL.createObjectURL(file),
    v;
  try {
    v = await loadVideo(url);
    if (v.duration > 180 || v.duration < 0.35)
      throw Error("Use a clip between 0.35 seconds and 3 minutes.");
    const total = Math.round(v.duration * fps);
    $("progress").max = total;
    let rows = await frames(v, total);
    if (cancelled) return;
    let cuts = cutsAt(rows, total, +$("sensitivity").value);
    let cues = [],
      warning = "";
    if ($("readText").checked)
      try {
        cues = await readWords(v, cuts, total);
      } catch {
        warning = "Text detection failed. You can still add text manually.";
      }
    if (cancelled) return;
    let card = total,
      afterCard = total;
    for (let j = 1; j < cuts.length - 1; j++) {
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
    applyTemplate({
      name: file.name.replace(/\.[^.]+$/, "").slice(0, 48) || "New edit",
      end: total,
      black: card,
      finale: afterCard,
      layout: nearestLayout(v.videoWidth, v.videoHeight),
      starts: cuts.map((c) => c.frame),
      effects: cuts.map((c) => c.fx),
      cues,
      subs: true,
    });
    msg(
      warning ||
        cuts.length +
          (cuts.length === 1 ? " shot · " : " shots · ") +
          cues.length +
          (cues.length === 1 ? " text cue." : " text cues.") +
          " Review the cuts and replace the samples.",
    );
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
};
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
