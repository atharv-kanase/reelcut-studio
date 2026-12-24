function preset(name, frames, fx) {
  const end = frames.reduce((a, b) => a + b, 0);
  let position = 0;
  return {
    name,
    end,
    black: end,
    finale: end,
    layout: "tall",
    subs: true,
    cues: [],
    starts: frames.map((n) => (position += n) - n),
    effects: frames.map(() => "template"),
    matches: frames.map((_, i) => ({ fx: fx[i % fx.length] })),
  };
}
const presets = [
  builtin,
  preset(
    "Quick cuts",
    [30, 15, 15, 30, 15, 15, 30, 30],
    ["push", "cut", "flash", "pull"],
  ),
  preset("Slow drift", [75, 75, 75, 75], ["pull", "fade", "push", "fade"]),
];
const covers = [3, 5, 8];
function showCards() {
  $("homeList").replaceChildren();
  const items = saved();
  for (const t of [...items.slice(0, 3), ...presets]) {
    const card = button("homeList", () => chooseTemplate(t));
    const index = presets.indexOf(t);
    const cover = document.createElement("span");
    cover.className = "cover";
    if (index < 0) {
      cover.classList.add("savedCover");
      cover.innerHTML = icon("M6 4h12v17l-6-4-6 4z");
    } else {
      cover.style.backgroundImage = "url(/images/" + covers[index] + ".jpg)";
    }
    const badge = document.createElement("span");
    const seconds = Math.round(t.end / fps);
    badge.textContent = Math.floor(seconds / 60) + ":" + pad(seconds % 60);
    cover.append(badge);
    const title = document.createElement("b");
    title.textContent = t.name;
    const detail = document.createElement("small");
    detail.textContent =
      t.starts.length +
      (t.starts.length === 1 ? " clip" : " clips") +
      " · " +
      (index < 0 ? "Saved" : "Preset");
    card.append(cover, title, detail);
  }
}
function openEditor() {
  $("workspace").hidden = false;
  $("home").hidden = true;
  document.body.classList.remove("at-home");
  window.scrollTo(0, 0);
}
$("backHome").onclick = () => {
  stop();
  $("notice").hidden = true;
  $("workspace").hidden = true;
  $("home").hidden = false;
  document.body.classList.add("at-home");
  $("resume").hidden = false;
  $("resume").textContent = "Resume edit · " + projectName;
  showCards();
  window.scrollTo(0, 0);
};
$("resume").onclick = () => {
  openEditor();
  paint();
};
$("homeHelp").onclick = () => $("guide").click();
$("allTemplates").onclick = () => $("library").click();
$("upload").onclick = () => $("reference").click();
$("playSample").onclick = () => chooseTemplate(builtin, true);
$("scanSettings").onclick = () => {
  $("warning").textContent = "";
  $("start").showModal();
};
function canReplace() {
  return (
    !media.length ||
    confirm(
      "Replace the open edit? Export first to keep your video. Unsaved clips and audio will be cleared.",
    )
  );
}
async function loadSamples() {
  if (!samples.length)
    samples = await Promise.all(
      sources.map((_, i) => pic("/images/" + (i + 1) + ".jpg")),
    );
}
async function chooseTemplate(t, play = false) {
  if (!canReplace()) return;
  $("shelf").close();
  openTask("Opening template");
  try {
    await loadSamples();
    if (!cancelled) {
      applyTemplate(t);
      if (play) $("play").click();
    }
  } catch (e) {
    msg(e.message);
  } finally {
    $("busy").close();
  }
}
