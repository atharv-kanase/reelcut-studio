const sources = [
  "https://unsplash.com/photos/a-person-looking-out-of-a-train-window-GQYPMTHUjbU",
  "https://unsplash.com/photos/silhouette-of-person-on-mountain-under-clear-blue-sky-gahPpU_r9-Q",
  "https://unsplash.com/photos/a-person-with-a-backpack-looking-at-the-sunset-hxR_hAnZLM8",
  "https://unsplash.com/photos/a-man-standing-on-top-of-a-mountain-at-sunset-6-Rx70iv6fQ",
  "https://unsplash.com/photos/a-man-walking-down-an-alley-way-at-night-PqW4IjnuNRU",
  "https://unsplash.com/photos/people-crossing-tokyo-crosswalk-Iu4aaGvNrgs",
  "https://unsplash.com/photos/brooklyn-bridge-and-nyc-skyline-at-sunset-7aGhY8yyHLU",
  "https://unsplash.com/photos/man-standing-on-green-grass-in-front-green-trees-field-near-mountains-HTs3iPHpPZs",
  "https://unsplash.com/photos/person-walking-on-rocky-forest-path-46gPlblkRSI",
  "https://unsplash.com/photos/a-person-standing-on-a-road-with-trees-on-either-side-of-it-LSQgXgbwIm8",
  "https://unsplash.com/photos/a-man-walking-down-a-dirt-road-next-to-a-forest-B-qs23wzOYQ",
  "https://unsplash.com/photos/a-person-looking-out-over-a-city-C9HqBpQzyds",
  "https://unsplash.com/photos/two-people-walking-in-a-park-at-sunset-L7wytL7aTvA",
];
const $ = (id) => document.getElementById(id),
  cv = $("preview"),
  ctx = cv.getContext("2d", { alpha: false });
const options = { subs: true },
  words = cueList.map((c) => c[3]),
  media = [],
  tiles = [],
  parts = [],
  edits = [];
let active = 1,
  f = 197,
  playing = false,
  started = false,
  zero = 0,
  rid,
  last = -1,
  noticeId,
  track = null,
  song = null,
  ac = null,
  cancelled = false;
const sec = (n) => (n / fps).toFixed(2),
  pad = (x) => String(x).padStart(2, "0"),
  icon = (p) => '<svg viewBox="0 0 24 24"><path d="' + p + '"/></svg>';
const msg = (t) => {
  $("notice").textContent = t;
  $("notice").hidden = false;
  clearTimeout(noticeId);
  noticeId = setTimeout(() => ($("notice").hidden = true), 5200);
};
function pic(src) {
  return new Promise((ok, fail) => {
    let a = new Image();
    a.onload = () => ok(a);
    a.onerror = () => fail(Error("Use a JPEG, PNG or supported video."));
    a.src = src;
  });
}
function model(el, video, url = "") {
  return {
    el,
    video,
    url,
    w: video ? el.videoWidth : el.width,
    h: video ? el.videoHeight : el.height,
    x: 0.5,
    y: 0.5,
    start: 0,
    duration: video ? el.duration : 0,
    zoom: 1,
  };
}
function button(parent, action) {
  let b = document.createElement("button");
  b.onclick = action;
  $(parent).append(b);
  return b;
}
function box(i) {
  markEffect(i);
  $("effect").value = effects[i];
  $("merge").disabled = i === starts.length - 1 || stops[i] !== starts[i + 1];
  let m = media[i];
  if (!m) return;
  $("name").textContent =
    pad(i + 1) +
    " · " +
    (m.url ? (m.video ? "Your video" : "Your photo") : shotNames[i]);
  $("shotTime").textContent =
    sec(starts[i]) + " – " + sec(stops[i]) + " s  /  " + sec(len(i)) + " s";
  $("zoom").value = m.zoom;
  $("zoomVal").textContent = m.zoom.toFixed(2) + "×";
  $("trimRow").hidden = !m.video;
  $("trim").max = Math.max(0, m.duration - len(i) / fps);
  $("trim").value = m.start;
  $("offset").textContent = m.start.toFixed(2) + " s";
  $("desc").textContent = m.video
    ? m.duration < len(i) / fps
      ? "Short clip · Last frame will hold for " +
        (len(i) / fps - m.duration).toFixed(2) +
        " s."
      : "Trimmed to fit · Clip audio muted."
    : m.url
      ? "Photo"
      : "Sample photo · Replace with your own footage.";
}
function update() {
  let i = indexFor(f);
  positionRail(i);
  if (i >= 0 && active !== i) {
    active = i;
    box(i);
  }
  tiles.forEach((el, n) => el.classList.toggle("active", i === n));
  parts.forEach(([el, j]) => el.classList.toggle("active", i === j));
  $("clock").textContent = sec(f) + " / " + sec(endFrame) + " s";
  $("seek").value = f;
}
function paint() {
  frameArt(ctx, f);
  update();
}
function stop() {
  playing = false;
  cancelAnimationFrame(rid);
  last = -1;
  for (const m of media) if (m && m.video) m.el.pause();
  if (song) {
    try {
      song.stop();
    } catch {}
    song = null;
  }
  $("play").innerHTML = icon("M7 4 20 12 7 20Z");
  $("play").ariaLabel = "Play";
}
function jump(frame, byUser = true) {
  stop();
  started = byUser;
  f = cap(frame, 0, endFrame - 1);
  let i = indexFor(f),
    m = media[i];
  if (m?.video) {
    m.el.currentTime = sourceTime(m, f, i);
  }
  paint();
}
function tick(now) {
  if (!playing) return;
  f = Math.max(0, Math.floor(((now - zero) * fps) / 1000));
  if (f >= endFrame) {
    jump(endFrame - 1);
    return;
  }
  let i = indexFor(f),
    m = media[i];
  if (last !== i) {
    if (media[last]?.video) media[last].el.pause();
    if (m?.video) {
      m.el.currentTime = sourceTime(m, f, i);
      if (!applied(i).step) m.el.play().catch(() => {});
    }
    last = i;
  }
  if (m?.video && applied(i).step) {
    const t = sourceTime(m, f, i);
    if (!m.el.seeking && Math.abs(m.el.currentTime - t) > 0.001)
      m.el.currentTime = t;
  }
  paint();
  rid = requestAnimationFrame(tick);
}
$("play").onclick = () => {
  if (playing) return stop();
  if (!started || f >= endFrame - 1) f = 0;
  started = playing = true;
  last = -1;
  zero = performance.now() - (f * 1000) / fps;
  if (track) startTrack(f / fps);
  $("play").innerHTML = icon("M6 4h4v16H6zM14 4h4v16h-4z");
  $("play").ariaLabel = "Pause";
  tick(performance.now());
};
$("rewind").onclick = () => jump(0);
$("seek").oninput = (e) => jump(+e.target.value);
$("zoom").oninput = (e) => {
  let z = +e.target.value;
  if (indexFor(f) < 0) jump(starts[active]);
  stop();
  media[active].zoom = z;
  box(active);
  paint();
};
$("trim").oninput = (e) => {
  media[active].start = +e.target.value;
  $("offset").textContent = media[active].start.toFixed(2) + " s";
  jump(starts[active]);
};
$("reset").onclick = () => {
  stop();
  Object.assign(media[active], { zoom: 1, x: 0.5, y: 0.5 });
  box(active);
  jump(starts[active]);
};
let drag = null;
const smallScreen = matchMedia("(pointer:coarse)").matches;
if (smallScreen) {
  $("files").accept = "video/*,image/*";
  $("one").accept = "video/*,image/*";
}
cv.onpointerdown = (e) => {
  if (indexFor(f) < 0) return;
  stop();
  let m = media[active];
  const size = pictureRect(cv);
  drag = {
    x: e.clientX,
    y: e.clientY,
    px: m.x,
    py: m.y,
    size,
    r: cropFrame(m, f, active, size.w, size.h),
  };
  cv.setPointerCapture(e.pointerId);
};
cv.onpointermove = (e) => {
  if (!drag) return;
  let m = media[active],
    s = cv.width / cv.getBoundingClientRect().width;
  if (drag.r.w > drag.size.w + 0.1)
    m.x = cap(
      drag.px - ((e.clientX - drag.x) * s) / (drag.r.w - drag.size.w),
      0,
      1,
    );
  if (drag.r.h > drag.size.h + 0.1)
    m.y = cap(
      drag.py - ((e.clientY - drag.y) * s) / (drag.r.h - drag.size.h),
      0,
      1,
    );
  paint();
};
cv.onlostpointercapture = () => (drag = null);
document.querySelectorAll("nav button").forEach(
  (b) =>
    (b.onclick = () => {
      document.querySelectorAll("nav button").forEach((btn) => {
        let show = b === btn;
        btn.classList.toggle("on", show);
        $(btn.dataset.tab).hidden = !show;
      });
    }),
);
$("subs").onchange = (e) => {
  options.subs = e.target.checked;
  paint();
};
$("resetText").onclick = () => {
  edits.forEach((el, i) => (el.value = words[i] = cueList[i][3]));
  paint();
};
function thumb(i) {
  let m = media[i],
    b = tiles[i];
  b.classList.toggle("added", !!m.url);
  b.innerHTML =
    '<img draggable="false" alt=""><span class="num">' +
    (m.url ? "✓ " : "") +
    pad(i + 1) +
    '</span><span class="dur">' +
    sec(len(i)) +
    "s</span>";
  b.firstChild.src = m.thumb || m.el.src;
  b.title = pad(i + 1) + " · " + shotNames[i] + " · " + sec(len(i)) + " s";
  b.ariaLabel = b.title;
  refreshStrip();
  const added = media.filter((x) => x?.url).length;
  $("count").textContent = added + " / " + starts.length + " added";
  $("import").hidden = added === starts.length;
  $("nextAudio").hidden = added !== starts.length;
}
function segment(i, n) {
  let b = button("timeline", () => jump(i < 0 ? black : starts[i]));
  b.style.flexGrow = n;
  b.textContent = n > 31 ? (i === -1 ? "T" : pad(i + 1)) : "";
  b.title = i < 0 ? "Title card" : shotNames[i];
  b.ariaLabel = b.title;
  if (i < 0) b.className = "gap";
  parts.push([b, i]);
}
let moving = -1;
function rebuild() {
  stop();
  $("shots").replaceChildren();
  $("timeline").replaceChildren();
  tiles.length = parts.length = 0;
  $("progress").max = endFrame;
  $("seek").max = endFrame - 1;
  $("meta").textContent =
    starts.length +
    (starts.length === 1 ? " shot  /  " : " shots  /  ") +
    sec(endFrame) +
    " s";
  $("hint").textContent =
    starts.length === 1
      ? "Choose a video or photo. It trims to fit."
      : "Choose " +
        starts.length +
        " clips in order, or one video at least " +
        (
          Math.ceil(
            (starts.reduce((sum, _, i) => sum + len(i), 0) / fps) * 10,
          ) / 10
        ).toFixed(1) +
        " s long to fill them all.";
  $("projectName").textContent = projectName;
  $("original").hidden = !livingAudio;
  let all = starts.map((_, i) => samples[i % samples.length]);
  all.forEach((img, i) => {
    media[i] ??= model(img, false);
    let b = button("shots", () => jump(starts[i]));
    tiles.push(b);
    thumb(i);
    b.draggable = !smallScreen;
    b.ondragstart = (e) => {
      moving = i;
      e.dataTransfer.setData("text/plain", String(i));
    };
    b.ondragend = () => (moving = -1);
    b.ondragover = (e) => {
      e.preventDefault();
      e.stopPropagation();
      b.classList.add("over");
    };
    b.ondragleave = () => b.classList.remove("over");
    b.ondrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      b.classList.remove("over");
      if (e.dataTransfer.files.length)
        return importFiles(e.dataTransfer.files, i);
      if (moving >= 0) {
        stop();
        [media[i], media[moving]] = [media[moving], media[i]];
        for (let j of [i, moving]) {
          let m = media[j];
          m.start = Math.max(0, Math.min(m.start, m.duration - len(j) / fps));
          thumb(j);
        }
        box(i);
        jump(starts[i]);
        moving = -1;
      }
    };
    if (i && starts[i] > stops[i - 1]) segment(-1, starts[i] - stops[i - 1]);
    segment(i, len(i));
  });
  drawCues();
  box(active);
  refreshStrip();
  $("export").disabled = $("play").disabled = false;
}
function loadVideo(url) {
  return new Promise((ok, fail) => {
    let v = document.createElement("video");
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute("playsinline", "");
    v.setAttribute("muted", "");
    v.preload = "auto";
    let timeout = setTimeout(() => fail(Error("Loading timed out.")), 15000);
    v.onloadeddata = () => {
      clearTimeout(timeout);
      if (!v.videoWidth || !Number.isFinite(v.duration))
        fail(Error("Unusable video"));
      else ok(v);
    };
    v.onerror = () => {
      clearTimeout(timeout);
      fail(Error("Unsupported video"));
    };
    v.src = url;
    v.load();
  });
}
function fileModel(el, vid, url) {
  let m = model(el, vid, url);
  if (vid) {
    let p = document.createElement("canvas");
    p.width = 256;
    p.height = 192;
    let r = cropFrame(m, 0, 0, 256, 192, true);
    p.getContext("2d").drawImage(el, r.x, r.y, r.w, r.h);
    m.poster = p;
    m.thumb = p.toDataURL("image/jpeg", 0.8);
    el.onseeked = () => {
      if (!playing && !$("busy").open && media[indexFor(f)]?.el === el) paint();
    };
  }
  return m;
}
async function importFiles(files, pos = null) {
  let list = Array.from(files);
  if (!list.length || $("busy").open) return;
  stop();
  let order = starts.map((_, i) => i);
  if (pos === null) order = order.filter((i) => !media[i].url);
  else order = order.slice(pos);
  if (!order.length) {
    msg("All slots are filled. Choose a shot and use Replace clip.");
    return;
  }
  let failed = [],
    n = 0;
  openTask("Adding clips", false);
  $("cancel").hidden = true;
  for (const file of list) {
    if (n >= order.length) break;
    let i = order[n],
      url = URL.createObjectURL(file),
      vid =
        file.type.startsWith("video/") ||
        /\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name);
    try {
      let el = vid ? await loadVideo(url) : await pic(url),
        m = fileModel(el, vid, url),
        old = media[i];
      if (old.url) discard(old);
      m.file = file;
      // One long video can cover all open slots. Share one decoder and URL
      // but keep crop and start time independent for each replacement.
      if (
        pos === null &&
        list.length === 1 &&
        vid &&
        order.length > 1 &&
        el.duration * fps + 0.01 >= order.reduce((sum, k) => sum + len(k), 0)
      ) {
        m.shared = { uses: order.length };
        let offset = 0;
        for (const k of order) {
          media[k] = { ...m, start: offset / fps };
          offset += len(k);
          thumb(k);
        }
        n = order.length;
        break;
      }
      media[i] = m;
      thumb(i);
      n++;
    } catch {
      URL.revokeObjectURL(url);
      failed.push(file.name);
    }
    $("progress").value = (n / Math.min(order.length, list.length)) * endFrame;
  }
  $("busy").close();
  $("cancel").hidden = false;
  if (n) {
    box(order[0]);
    jump(starts[order[0]]);
    started = false;
  }
  if (failed.length)
    msg("Could not load " + failed.join(", ") + ". Try H.264 MP4 or JPG.");
  else if (n < list.length) msg("Added " + n + " clips. No more open slots.");
  else if (media.every((m) => m.url)) {
    $("hint").textContent = "All clips ready. Add audio or export.";
    $("notice").hidden = true;
  } else msg(n === 1 ? "Clip added." : "Added " + n + " clips.");
}
$("import").onclick = () => $("files").click();
$("nextAudio").onclick = () => {
  audioTab();
  if (!track) $("audio").click();
};
$("replace").onclick = () => $("one").click();
$("files").onchange = (e) => {
  importFiles(e.target.files);
  e.target.value = "";
};
$("one").onchange = (e) => {
  importFiles(e.target.files, active);
  e.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  if (!e.dataTransfer.files.length || document.querySelector("dialog[open]"))
    return;
  if (!$("home").hidden) analyzeReference(e.dataTransfer.files[0]);
  else importFiles(e.dataTransfer.files);
};
$("guide").onclick = () => {
  stop();
  $("help").showModal();
};
$("close").onclick = () => $("help").close();
document.onkeydown = (e) => {
  if (
    e.code === "Space" &&
    $("home").hidden &&
    !/INPUT|BUTTON|SELECT|A/.test(e.target.tagName) &&
    !document.querySelector("dialog[open]")
  ) {
    e.preventDefault();
    $("play").click();
  }
};
function openTask(t, run = true) {
  $("handoff").hidden = true;
  $("shareVideo").hidden = true;
  cancelled = false;
  $("status").textContent = t;
  $("progress").hidden = false;
  $("progress").max = endFrame;
  $("progress").value = 0;
  $("detail").textContent = run ? "Keep this tab open." : "";
  $("cancel").textContent = "Cancel";
  $("download").hidden = true;
  $("busy").showModal();
}
$("busy").oncancel = (e) => {
  if (!$("progress").hidden) {
    e.preventDefault();
    if (!$("cancel").hidden) cancelled = true;
  }
};
$("cancel").onclick = () => {
  if ($("progress").hidden) $("busy").close();
  else cancelled = true;
};
