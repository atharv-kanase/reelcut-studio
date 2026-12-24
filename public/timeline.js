const strip = $("strip"),
  rail = $("rail"),
  wave = $("wave");
let mixed = null,
  gain = 1,
  offsetSec = 0;
function refreshStrip() {
  if (parts.length !== starts.length + (black < endFrame ? 1 : 0)) return;
  const inner = $("stripInner");
  inner.style.width = "max(100%," + Math.round((endFrame / fps) * 43) + "px)";
  $("ruler").replaceChildren();
  const every = endFrame > 900 ? 5 : 2;
  for (let j = 0; j < endFrame / fps; j += every) {
    const span = document.createElement("span");
    span.style.left = (100 * j * fps) / endFrame + "%";
    span.textContent = j + "s";
    $("ruler").append(span);
  }
  for (const [btn, i] of parts) {
    if (i === -1) continue;
    btn.style.backgroundImage =
      'linear-gradient(0deg,#0009,transparent 60%),url("' +
      tiles[i].firstChild.src +
      '")';
    btn.onclick = () => {
      jump(starts[i]);
      if (document.querySelector("nav .on").dataset.tab !== "motion")
        document.querySelector("[data-tab=clips]").click();
    };
  }
  drawWave();
}
function positionRail(i) {
  let ratio = f / endFrame;
  $("pin").style.left = ratio * 100 + "%";
  let x = ratio * strip.scrollWidth;
  if (x < strip.scrollLeft || x > strip.scrollLeft + strip.clientWidth - 2)
    strip.scrollLeft = x - strip.clientWidth * 0.4;
}
function markEffect(i) {
  const label = effectName(matches[i]);
  $("matchInfo").textContent = "Template · " + label;
  $("autoLabel").hidden = effects[i] !== "template";
  $("autoLabel").textContent = "Auto match · " + label;
  $("effect").title = label;
  $("earlier").disabled = i === 0;
  $("later").disabled = i === starts.length - 1;
  $("targetClip").textContent =
    "Shot " + pad(i + 1) + " · " + sec(len(i)) + " s";
  for (const b of $("fxChoices").children)
    b.classList.toggle("picked", b.dataset.fx === effects[i]);
}
function moveClip(delta) {
  const i = active,
    j = active + delta;
  if (j < 0 || j >= media.length) return;
  stop();
  [media[i], media[j]] = [media[j], media[i]];
  for (const n of [i, j]) {
    const m = media[n];
    m.start = Math.max(0, Math.min(m.start, m.duration - len(n) / fps));
    thumb(n);
  }
  jump(starts[j]);
}
$("earlier").onclick = () => moveClip(-1);
$("later").onclick = () => moveClip(1);
function markLayout() {
  for (const b of $("formats").children)
    b.classList.toggle("picked", b.dataset.layout === $("layout").value);
}
for (const o of $("effect").options) {
  const b = button("fxChoices", () => {
    $("effect").value = o.value;
    $("effect").dispatchEvent(new Event("change"));
    $("play").click();
  });
  b.dataset.fx = o.value;
  b.textContent = o.textContent;
}
for (const o of $("layout").options) {
  const b = button("formats", () => {
    $("layout").value = o.value;
    $("layout").dispatchEvent(new Event("change"));
  });
  b.dataset.layout = o.value;
  b.textContent = o.textContent;
}
$("ruler").onclick = (e) =>
  jump(
    Math.round(
      ((e.clientX - $("ruler").getBoundingClientRect().left) /
        $("ruler").clientWidth) *
        endFrame,
    ),
  );
function mixedTrack() {
  if (mixed) return mixed;
  const rate = track.sampleRate,
    from = Math.round(offsetSec * rate);
  const frames = Math.max(
    1,
    Math.min(track.length - from, Math.floor((endFrame * rate) / fps)),
  );
  mixed = ac.createBuffer(2, frames, rate);
  for (let n = 0; n < 2; n++) {
    const data = mixed.getChannelData(n),
      input = track.getChannelData(Math.min(n, track.numberOfChannels - 1));
    const fade = $("fades").checked ? Math.min(frames / 2, rate * 0.42) : 0;
    if (!fade && gain === 1) {
      data.set(input.subarray(from, from + frames));
      continue;
    }
    for (let i = 0; i < frames; i++)
      data[i] =
        (input[from + i] || 0) *
        gain *
        (fade ? Math.min(1, i / fade, (frames - i - 1) / fade) : 1);
  }
  return mixed;
}
function startTrack(time) {
  let buffer = mixedTrack();
  if (time >= buffer.duration) return;
  ac.resume().catch(() => msg("Tap play again to enable audio."));
  song = ac.createBufferSource();
  song.buffer = buffer;
  song.connect(ac.destination);
  song.start(0, time);
}
function drawWave() {
  const g = wave.getContext("2d");
  g.clearRect(0, 0, wave.width, wave.height);
  rail.classList.toggle("loaded", !!track);
  if (!track) return;
  let samples = track.getChannelData(0),
    step = (track.sampleRate * endFrame) / (fps * wave.width),
    start = offsetSec * track.sampleRate;
  g.fillStyle = "#b0a0ff";
  for (let x = 0; x < wave.width; x += 5) {
    let peak = 0;
    let a = Math.floor(start + x * step);
    if (a >= samples.length) break;
    for (let j = 0; j < step * 5; j += Math.max(1, Math.floor(step / 30)))
      peak = Math.max(peak, Math.abs(samples[a + j] || 0));
    let height = 2 + Math.min(56, peak * 78 * gain);
    g.fillRect(x, 30 - height / 2, 3, height);
  }
}
const audioTab = () => document.querySelector("[data-tab=sound]").click();
rail.onclick = () => {
  audioTab();
  if (!track) $("audio").click();
};
$("pickSound").onclick = () => $("audio").click();
$("fromVideo").onclick = () => $("videoSound").click();
let audioFile = null;
function decodeSound(file) {
  ac ??= new AudioContext({ sampleRate: 48000 });
  import("/lib/audio.mjs").catch(() => {});
  return file.arrayBuffer().then((bytes) => ac.decodeAudioData(bytes));
}
function installSound(file, buffer, mix = {}) {
  audioFile = file;
  track = buffer;
  mixed = null;
  gain = mix.gain ?? 1;
  offsetSec = mix.offsetSec ?? 0;
  $("audioTrim").max = Math.max(0, track.duration - 0.05);
  $("audioTrim").value = offsetSec;
  $("volume").value = Math.round(gain * 100);
  $("fades").checked = !!mix.fades;
  $("vol").textContent = $("volume").value + "%";
  $("audioIn").textContent = offsetSec.toFixed(2) + " s";
  $("audioName").textContent =
    file.name + " · " + track.duration.toFixed(2) + " s";
  $("railName").textContent = file.name;
  $("nextAudio").textContent = "Edit audio";
  $("removeSound").hidden = $("mix").hidden = false;
  drawWave();
}
$("audio").onchange = $("videoSound").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  stop();
  openTask("Reading audio");
  $("cancel").hidden = true;
  try {
    // Decoding doesn't need permission to start speaker playback. An iPhone
    // may leave resume() pending after the file picker has dismissed.
    installSound(file, await decodeSound(file));
    jump(0);
    $("notice").hidden = true;
    window.scrollTo(0, 0);
  } catch {
    msg("Unable to decode this file. Choose an MP3, WAV or M4A from Files.");
  } finally {
    $("busy").close();
    $("cancel").hidden = false;
  }
};
$("volume").oninput =
  $("audioTrim").oninput =
  $("fades").onchange =
    () => {
      stop();
      mixed = null;
      gain = +$("volume").value / 100;
      offsetSec = +$("audioTrim").value;
      $("vol").textContent = $("volume").value + "%";
      $("audioIn").textContent = offsetSec.toFixed(2) + " s";
      drawWave();
    };
$("removeSound").onclick = () => {
  stop();
  audioFile = null;
  track = mixed = null;
  offsetSec = 0;
  gain = 1;
  $("removeSound").hidden = $("mix").hidden = true;
  $("railName").textContent = "＋ Add audio";
  $("nextAudio").textContent = "Add audio";
  $("audioName").textContent =
    "Select your own audio or extract it from a video. Clip audio stays muted.";
  drawWave();
};
init();
