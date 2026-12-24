// Explicit, local, single-draft storage. Save the metadata and files
// atomically so a quota failure never replaces a working draft.
function makeDraft() {
  const files = [];
  function index(file) {
    if (!file) return -1;
    const n = files.indexOf(file);
    return n < 0 ? files.push(file) - 1 : n;
  }
  return {
    template: snapshot(projectName),
    quality: $("quality").value,
    playhead: f,
    selected: active,
    tab: document.querySelector("nav .on").dataset.tab,
    clips: media.map((m) => ({
      fileIndex: index(m.file),
      sample: samples.indexOf(m.el),
      video: m.video,
      x: m.x,
      y: m.y,
      zoom: m.zoom,
      start: m.start,
    })),
    sound: {
      fileIndex: index(audioFile),
      gain,
      offsetSec,
      fades: $("fades").checked,
    },
    files,
  };
}
function draftStore(action, write = false) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("reelcut-drafts", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("draft");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("draft", write ? "readwrite" : "readonly");
        const result = action(tx.objectStore("draft"));
        tx.oncomplete = () => resolve(result?.result);
        tx.onabort = () => reject(tx.error);
      } catch (e) {
        reject(e);
      } finally {
        db.close();
      }
    };
  });
}
async function refreshDraft() {
  try {
    const title = await draftStore((store) => store.get("title"));
    $("draftRow").hidden = !title;
    $("draftName").textContent = title || "";
  } catch {
    $("draftRow").hidden = true;
  }
}
$("keepDraft").onclick = async () => {
  const button = $("keepDraft");
  button.disabled = true;
  const draft = makeDraft();
  const info = $("draftInfo");
  $("cancel").disabled = true;
  try {
    const existing = await draftStore((store) => store.get("title"));
    if (
      existing &&
      !confirm(
        "Replace your saved draft “" + existing + "” and its local files?",
      )
    ) {
      button.disabled = false;
      return;
    }
    info.textContent = "Saving clips and audio on this device…";
    await draftStore((store) => {
      store.put(draft, "project");
      store.put(draft.template.name, "title");
    }, true);
    button.textContent = "Draft saved";
    info.textContent =
      "Reopen this edit from Saved draft on Reelcut’s home screen. Clearing site data removes it.";
    await refreshDraft();
  } catch {
    info.textContent =
      "Couldn’t save the draft. Check available storage and browser permissions. Your MP4 is still available.";
    button.disabled = false;
  } finally {
    $("cancel").disabled = false;
  }
};
$("deleteDraft").onclick = async () => {
  if (!confirm("Delete this draft and its local media copies?")) return;
  try {
    await draftStore((store) => store.clear(), true);
    await refreshDraft();
  } catch {
    msg("Couldn’t delete the saved draft.");
  }
};
async function restoreMedia(draft) {
  const sources = new Map();
  const restored = [];
  try {
    for (const clip of draft.clips) {
      const { x, y, zoom, start, fileIndex, video, sample } = clip;
      const file = draft.files[fileIndex];
      let m;
      if (fileIndex === -1) {
        m = model(samples[sample], false);
      } else if (sources.has(fileIndex)) {
        m = { ...sources.get(fileIndex) };
        m.shared.uses++;
      } else {
        const url = URL.createObjectURL(file);
        try {
          const el = video ? await loadVideo(url) : await pic(url);
          m = fileModel(el, video, url);
          m.file = file;
          m.shared = { uses: 1 };
          sources.set(fileIndex, m);
        } catch (error) {
          URL.revokeObjectURL(url);
          throw error;
        }
      }
      restored.push(Object.assign(m, { x, y, zoom, start }));
      $("progress").value = restored.length;
      if (cancelled) throw Error("Cancelled");
    }
    return restored;
  } catch (error) {
    restored.forEach(discard);
    throw error;
  }
}
$("openDraft").onclick = async () => {
  if (!canReplace()) return;
  openTask("Opening saved draft");
  try {
    const draft = await draftStore((store) => store.get("project"));
    if (!draft) throw Error("Missing draft");
    $("progress").max = draft.clips.length;
    await loadSamples();
    if (cancelled) return;
    const sound = draft.files[draft.sound.fileIndex];
    const buffer = sound ? await decodeSound(sound) : null;
    if (cancelled) return;
    const files = await restoreMedia(draft);
    $("quality").value = draft.quality;
    applyTemplate(draft.template, files);
    if (sound) installSound(sound, buffer, draft.sound);
    document.querySelector("nav [data-tab=" + draft.tab + "]")?.click();
    active = draft.selected;
    box(active);
    jump(draft.playhead);
    if (files.every((m) => m.url))
      $("hint").textContent = "All clips restored. Continue editing or export.";
  } catch {
    if (!cancelled)
      msg(
        "Couldn’t reopen this draft. Check your browser’s available storage and media support.",
      );
  } finally {
    $("busy").close();
  }
};
refreshDraft();
