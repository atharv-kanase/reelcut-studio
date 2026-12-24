// The Web Share API opens the system picker. Only the user can select Edits.
let cutFiles = null,
  cutJob = null;
const clipURLs = [];
function boundariesForExport(starts, black, end) {
  return [...new Set([...starts, black, end])].sort((a, b) => a - b);
}
function canSend(files) {
  try {
    return !!(navigator.share && navigator.canShare?.({ files }));
  } catch {
    return false;
  }
}
function showHandoff() {
  $("handoff").hidden = false;
  $("download").href = savedURL;
  $("transferModes").hidden =
    boundariesForExport(starts, black, endFrame).length < 3;
  $("keepDraft").disabled = false;
  $("keepDraft").textContent = "Save editable draft";
  $("draftInfo").textContent =
    "Keep your timeline, original files and audio settings in this browser. Only Reelcut can reopen this draft.";
  $("clipDownloads").open = false;
  showFiles(false);
}
function transferMessage(message = "") {
  $("shareError").textContent = message;
  $("shareError").hidden = !message;
}
function showFiles(separate) {
  const files = separate ? cutFiles : [shareFile];
  const ready = !!files;
  const canShare = ready && canSend(files);
  $("whole").setAttribute("aria-pressed", String(!separate));
  $("separate").setAttribute("aria-pressed", String(separate));
  $("shareVideo").hidden = !canShare;
  $("download").hidden = separate;
  $("clipDownloads").hidden = !separate || !ready;
  $("shareLabel").textContent =
    separate && ready ? "Share " + files.length + " clips" : "Share video";
  $("transferInfo").textContent = separate
    ? ready
      ? files.length +
        " numbered clips to trim or reorder. Text and effects are part of each clip." +
        (track ? " For uninterrupted sound, use One video." : "")
      : "Separating the timeline into clips…"
    : "Import the finished MP4 as one clip. Text and effects stay in the picture.";
  $("transferHelp").textContent = !ready
    ? ""
    : canShare
      ? "Choose Edits if it appears. Otherwise tap " +
        (separate ? "Save Videos" : "Save Video") +
        ", then open Edits → Projects → + → Gallery. " +
        (separate
          ? "Select the clips in number order."
          : "Select your saved video.")
      : "Save " +
        (separate ? "the numbered clips below" : "the MP4") +
        " to Photos. Open Edits → Projects → + → Gallery and select " +
        (separate ? "the clips in number order." : "your video.");
  transferMessage();
}
$("whole").onclick = () => {
  cutJob?.abort();
  cutJob = null;
  showFiles(false);
};
$("separate").onclick = async () => {
  showFiles(true);
  if (cutFiles || cutJob) return;
  const job = (cutJob = new AbortController());
  try {
    const { splitExport } = await import("/lib/scan.mjs");
    if (job.signal.aborted) return;
    const files = await splitExport(
      shareFile,
      boundariesForExport(starts, black, endFrame),
      fps,
      Mp4Muxer,
      job.signal,
    );
    if (job.signal.aborted) return;
    cutFiles = files;
    for (const file of files) {
      const link = document.createElement("a");
      link.download = link.textContent = file.name;
      link.href = URL.createObjectURL(file);
      clipURLs.push(link.href);
      $("clipLinks").append(link);
    }
    showFiles(true);
    $("clipDownloads").open = $("shareVideo").hidden;
  } catch {
    if (!job.signal.aborted) {
      showFiles(false);
      transferMessage(
        "This browser couldn’t separate the clips. Your full video is still available.",
      );
    }
  } finally {
    if (job === cutJob) cutJob = null;
  }
};
$("shareVideo").onclick = async () => {
  const files =
    $("whole").getAttribute("aria-pressed") === "true" ? [shareFile] : cutFiles;
  if (!files?.length || !files[0]) return;
  transferMessage();
  try {
    // Do not await anything before share(). iOS requires the tap itself.
    await navigator.share({ files });
  } catch (e) {
    if (e.name === "AbortError") return;
    if (files.length > 1) $("clipDownloads").open = true;
    transferMessage(
      files.length > 1
        ? "Sharing failed. Save the clips individually below."
        : "Sharing failed. Use Save MP4 instead.",
    );
  }
};
$("busy").addEventListener("close", () => {
  if ($("handoff").hidden) return;
  cutJob?.abort();
  cutJob = cutFiles = null;
  for (const url of clipURLs.splice(0)) URL.revokeObjectURL(url);
  $("clipLinks").replaceChildren();
  $("handoff").hidden = true;
});
