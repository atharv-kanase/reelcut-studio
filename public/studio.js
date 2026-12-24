const ratios = {
  wide: 4 / 3,
  tall: 9 / 16,
  land: 16 / 9,
  square: 1,
  feed: 4 / 5,
};
let sourceFrame = null,
  outWidth = 1440,
  outHeight = 1080,
  effects = starts.map(() => "template"),
  matches = starts.map((_, i) => sampleMotionEffect(i)),
  projectName = "Living.",
  livingAudio = true,
  samples = [],
  storeKey = "reelcut.v1";
// Store the sample's original still-image movement in the slot so video
// replacements follow it too.
function sampleMotionEffect(i) {
  const amount = 0.012 + 0.048 * Math.min(1, len(i) / 80);
  const from = i % 2 ? 1 : 1 + amount,
    to = i % 2 ? 1 + amount : 1;
  return {
    fx: "cut",
    path: {
      label: i % 2 ? "Zoom in" : "Zoom out",
      padX: 0,
      padY: 0,
      angle: 0,
      keys: [
        [0, from, 0, 0, 0],
        [len(i), to, 0, 0, 0],
      ],
    },
  };
}
function snapshot(name) {
  return {
    name,
    livingAudio,
    end: endFrame,
    black,
    finale,
    starts: [...starts],
    effects: [...effects],
    matches: matches.map((m) => ({ ...m })),
    layout: $("layout").value,
    sourceFrame,
    subs: options.subs,
    cues: cueList.map(([a, b, k, , style], i) => [a, b, k, words[i], style]),
  };
}
const builtin = snapshot("Living.");
function dimensions() {
  let ratio =
      $("layout").value === "source"
        ? sourceFrame.width / sourceFrame.height
        : ratios[$("layout").value],
    height = +$("quality").value;
  let pair = (h) =>
    ratio < 1
      ? [h, Math.round(h / ratio / 2) * 2]
      : [Math.round((h * ratio) / 2) * 2, h];
  [outWidth, outHeight] = pair(height);
  [cv.width, cv.height] = pair(720);
  $("size").textContent = outWidth + " × " + outHeight;
  $("resolution").textContent = outWidth + " × " + outHeight + " · 30 fps";
  $("composition").textContent =
    sourceFrame && $("layout").value === "source"
      ? "Original canvas · " +
        sourceFrame.width +
        " × " +
        sourceFrame.height +
        " · Picture " +
        sourceFrame.w +
        " × " +
        sourceFrame.h
      : "Choose a frame shape. Drag the preview to position your clip.";
  markLayout();
}
$("layout").onchange = $("quality").onchange = () => {
  stop();
  dimensions();
  paint();
};
function discard(m) {
  if (!m?.url) return;
  if (m.shared && --m.shared.uses > 0) return;
  if (m.video) {
    m.el.onseeked = null;
    m.el.removeAttribute("src");
    m.el.load();
  }
  URL.revokeObjectURL(m.url);
}
function applyTemplate(t, restoredMedia = []) {
  stop();
  $("notice").hidden = true;
  $("removeSound").click();
  media.forEach(discard);
  media.length = 0;
  media.push(...restoredMedia);
  projectName = t.name;
  livingAudio = !!t.livingAudio;
  endFrame = t.end;
  black = t.black;
  finale = t.finale;
  starts = t.starts.slice();
  stops = starts.map((n, i) =>
    starts[i + 1] === finale && black < finale
      ? black
      : (starts[i + 1] ?? endFrame),
  );
  effects = t.effects.slice();
  matches = starts.map((_, i) => t.matches?.[i] ?? { fx: t.effects[i] });
  if (!t.matches) effects = starts.map(() => "template");
  shotNames = starts.map((_, i) => "Shot " + pad(i + 1));
  cueList = t.cues.map((c) => c.slice());
  words.splice(0, words.length, ...cueList.map((c) => c[3]));
  sourceFrame = t.sourceFrame ?? null;
  const original = $("layout").querySelector('[value="source"]');
  const format = $("formats").querySelector('[data-layout="source"]');
  original.hidden = format.hidden = !sourceFrame;
  if (sourceFrame) {
    original.textContent = "Original";
    format.textContent =
      "Original · " + sourceFrame.width + " × " + sourceFrame.height;
  }
  $("layout").value = t.layout;
  for (const cue of cueList) if (cue[4]?.ink) loadInk(cue[4]);
  $("subs").checked = options.subs = t.subs;
  active = 0;
  openEditor();
  document.querySelector("[data-tab=clips]").click();
  dimensions();
  rebuild();
  jump(starts[active], false);
}
function drawCues() {
  $("cues").replaceChildren();
  edits.length = 0;
  cueList.forEach((cue, i) => {
    let row = document.createElement("div");
    row.className = "editrow";
    row.innerHTML =
      '<div class="row"><input aria-label="Text" class="word" maxlength="75" placeholder="Your text"><button class="plain" aria-label="Delete text">×</button></div><div class="row timing"><input type="number" step=".01" min="0" aria-label="Start seconds"><span>to</span><input type="number" step=".01" min="0" aria-label="End seconds"><span>s</span><select aria-label="Text style"><option value="sub">Caption</option><option value="hero">Headline</option><option value="card">Centre</option><option value="win">Fade out</option></select></div>';
    let [w, a, b] = row.querySelectorAll("input"),
      k = row.querySelector("select");
    w.value = words[i];
    if (cue[4]?.ink)
      w.title =
        "Using the lettering from your reel. Editing uses a substitute font.";
    a.value = sec(cue[0]);
    b.value = sec(cue[1]);
    k.value = cue[2];
    edits.push(w);
    w.onfocus = () => jump(cue[0]);
    w.oninput = () => {
      words[i] = w.value;
      paint();
    };
    k.onchange = () => {
      cue[2] = k.value;
      jump(cue[0]);
    };
    a.onchange = b.onchange = () => {
      cue[0] = cap(Math.round(+a.value * fps), 0, endFrame - 1);
      cue[1] = cap(Math.round(+b.value * fps), cue[0] + 1, endFrame);
      a.value = sec(cue[0]);
      b.value = sec(cue[1]);
      jump(cue[0]);
    };
    row.querySelector("button").onclick = () => {
      cueList.splice(i, 1);
      words.splice(i, 1);
      drawCues();
      paint();
    };
    $("cues").append(row);
  });
  $("resetText").hidden = !cueList.length;
}
$("addCue").onclick = () => {
  stop();
  cueList.push([f, Math.min(f + 60, endFrame), "sub", ""]);
  words.push("");
  $("subs").checked = options.subs = true;
  drawCues();
  edits.at(-1).focus();
};
$("split").onclick = () => {
  const i = indexFor(f);
  stop();
  if (i < 0 || f - starts[i] < 3 || stops[i] - f < 3)
    return msg("Choose a point at least 0.1 seconds inside a shot.");
  if (starts.length >= 100) return msg("This edit is at the 100-shot limit.");
  starts.splice(i + 1, 0, f);
  stops.splice(i, 0, f);
  media.splice(i + 1, 0, null);
  shotNames.splice(i + 1, 0, "New shot");
  effects.splice(i + 1, 0, "cut");
  matches.splice(i + 1, 0, {});
  active = i + 1;
  rebuild();
  jump(f);
};
$("merge").onclick = () => {
  const i = active;
  if (stops[i] !== starts[i + 1]) return;
  if (media[i + 1].url && !confirm("Remove the next clip and extend this one?"))
    return;
  stop();
  discard(media[i + 1]);
  media.splice(i + 1, 1);
  starts.splice(i + 1, 1);
  stops.splice(i, 1);
  effects.splice(i + 1, 1);
  matches.splice(i + 1, 1);
  shotNames.splice(i + 1, 1);
  rebuild();
  jump(starts[i]);
};
$("effect").onchange = (e) => {
  effects[active] = e.target.value;
  box(active);
  jump(starts[active]);
};
function saved() {
  try {
    return JSON.parse(localStorage.getItem(storeKey) || "[]");
  } catch {
    return [];
  }
}
function saveAll(records) {
  try {
    localStorage.setItem(storeKey, JSON.stringify(records));
    return true;
  } catch {
    msg("Storage is full or unavailable in this browser.");
    return false;
  }
}
$("save").onclick = () => {
  stop();
  $("titleInput").value = projectName;
  $("saver").showModal();
};
$("saveForm").onsubmit = (e) => {
  e.preventDefault();
  let name = $("titleInput").value.trim() || "New template",
    items = saved();
  if (
    items.some((t) => t.name === name) &&
    !confirm("Replace this saved template?")
  )
    return;
  if (saveAll([snapshot(name), ...items.filter((t) => t.name !== name)])) {
    $("saver").close();
    projectName = name;
    $("projectName").textContent = name;
    msg("Template saved on this device.");
  } else $("saver").close();
};
function fillList() {
  $("list").replaceChildren();
  for (let t of [...saved(), ...presets]) {
    let row = document.createElement("div");
    row.className = "row record";
    let load = document.createElement("button");
    load.className = "grow";
    load.textContent =
      t.name +
      " · " +
      t.starts.length +
      (t.starts.length === 1 ? " shot" : " shots") +
      (presets.includes(t) ? " · Sample" : "");
    load.onclick = () => chooseTemplate(t);
    row.append(load);
    if (!presets.includes(t)) {
      let d = document.createElement("button");
      d.textContent = "Delete";
      d.className = "plain";
      d.onclick = () => {
        if (confirm("Delete " + t.name + "?")) {
          saveAll(saved().filter((v) => v.name !== t.name));
          fillList();
          showCards();
        }
      };
      row.append(d);
    }
    $("list").append(row);
  }
}
$("library").onclick = () => {
  stop();
  fillList();
  $("shelf").showModal();
};
$("export").onclick = () => {
  stop();
  let count = media.filter((m) => !m.url).length;
  $("checkInfo").textContent = [
    outWidth + " × " + outHeight + " at 30 fps.",
    count
      ? count +
        (count === 1
          ? " sample shot will be included."
          : " sample shots will be included.")
      : "All shots replaced.",
    track ? "Soundtrack included." : "Silent video.",
    outWidth * outHeight > 3000000
      ? "4K needs more memory and a compatible device."
      : "",
  ].join(" ");
  $("check").showModal();
};
$("confirmExport").onclick = () => {
  $("check").close();
  exportMovie();
};
function init() {
  showCards();
  sources.forEach((s, i) => {
    let a = document.createElement("a");
    a.href = s;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Photo " + (i + 1);
    $("credits").append(a);
  });
}
