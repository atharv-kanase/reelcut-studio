async function seekVideo(v, time) {
  if (
    !v.seeking &&
    Math.abs(v.currentTime - time) < 0.0005 &&
    v.readyState >= 2
  )
    return;
  await new Promise((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      v.removeEventListener("seeked", done);
      resolve();
    };
    const timer = setTimeout(() => {
      v.removeEventListener("seeked", done);
      reject(Error("Could not read a video frame. Try an H.264 MP4."));
    }, 8000);
    v.addEventListener("seeked", done);
    v.currentTime = time;
  });
}
// Decode each requested moment once, including stepped motion and held frames.
// Browsers without a compatible VideoDecoder retain the seek-based path.
async function* exportFrames() {
  let decode;
  if (window.VideoDecoder && media.some((m) => m.file)) {
    try {
      decode = (await import("/lib/scan.mjs")).decodeShot;
    } catch {}
  }
  for (let j = 0; j < endFrame;) {
    const i = indexFor(j),
      m = media[i];
    if (!m?.video) {
      yield [j++, null];
      continue;
    }
    const stop = stops[i],
      times = [],
      runs = [];
    for (let k = j; k < stop; k++) {
      const t = sourceTime(m, k, i);
      if (t !== times.at(-1)) {
        times.push(t);
        runs.push(k);
      }
    }
    runs.push(stop);
    let stream = decode && m.file ? decode(m.file, times) : null;
    try {
      for (let n = 0; n < times.length; n++) {
        let canvas;
        if (stream) {
          try {
            canvas = (await stream.next()).value;
          } catch {
            stream = null;
          }
          if (!canvas) stream = null;
        }
        if (!canvas) await seekVideo(m.el, times[n]);
        while (j < runs[n + 1]) yield [j++, canvas];
      }
    } finally {
      await stream?.return();
    }
  }
}
let savedURL, shareFile;
$("shareVideo").onclick = async () => {
  if (!shareFile) return;
  try {
    await navigator.share({ files: [shareFile] });
  } catch (e) {
    if (e.name !== "AbortError")
      $("detail").textContent = "Use Save MP4 to download the file instead.";
  }
};
async function exportMovie() {
  stop();
  openTask("Exporting MP4");
  let encoder, err;
  const cfg = {
    codec: "avc1.420028",
    width: outWidth,
    height: outHeight,
    framerate: 30,
    bitrate:
      outHeight * outWidth > 3000000
        ? 32000000
        : outHeight * outWidth > 1100000
          ? 11000000
          : 5500000,
    latencyMode: "realtime",
    avc: { format: "avc" },
  };
  try {
    let supported = false;
    if (window.VideoEncoder) {
      for (const codec of outWidth * outHeight > 3000000
        ? ["avc1.640033", "avc1.4D4033", "avc1.420033"]
        : ["avc1.420028", "avc1.42E028", "avc1.4D4028", "avc1.640028"]) {
        cfg.codec = codec;
        try {
          if ((await VideoEncoder.isConfigSupported(cfg)).supported) {
            supported = true;
            break;
          }
        } catch {}
      }
    }
    if (!supported)
      throw Error(
        "This quality is unavailable here. Try 720p or an updated browser.",
      );
    let target = new Mp4Muxer.ArrayBufferTarget(),
      mux = new Mp4Muxer.Muxer({
        target,
        video: {
          codec: "avc",
          width: outWidth,
          height: outHeight,
          frameRate: 30,
        },
        ...(track
          ? { audio: { codec: "aac", numberOfChannels: 2, sampleRate: 48000 } }
          : {}),
        fastStart: "in-memory",
        firstTimestampBehavior: "offset",
      });
    const fail = (e) => (err = e);
    encoder = new VideoEncoder({
      output: (data, meta) => mux.addVideoChunk(data, meta),
      error: fail,
    });
    encoder.configure(cfg);
    if (track) {
      $("status").textContent = "Preparing audio";
      $("detail").textContent = "Mixing the soundtrack…";
      const { muxTrack } = await import("/lib/audio.mjs");
      let prev = -1;
      await muxTrack(mux, mixedTrack(), (fraction) => {
        const percent = Math.floor(fraction * 100);
        if (percent === prev) return;
        prev = percent;
        $("progress").value = fraction * endFrame;
        $("detail").textContent = "Encoding audio · " + percent + "%";
      });
      $("progress").value = 0;
    }
    $("status").textContent = "Exporting MP4";
    $("detail").textContent = "Preparing video…";
    const out = document.createElement("canvas");
    out.width = outWidth;
    out.height = outHeight;
    const c = out.getContext("2d", { alpha: false }),
      us = (n) => Math.round((n * 1e6) / 30);
    for await (const [j, canvas] of exportFrames()) {
      if (err) throw err;
      if (cancelled) {
        $("busy").close();
        return;
      }
      frameArt(c, j, canvas);
      const vf = new VideoFrame(out, {
        timestamp: us(j),
        duration: us(j + 1) - us(j + 0),
      });
      encoder.encode(vf, {
        keyFrame: j % 60 === 0 || starts.includes(j) || j === black,
      });
      vf.close();
      $("progress").value = j + 1;
      if (j % 10 === 0)
        $("detail").textContent =
          Math.floor(((j + 1) / endFrame) * 100) +
          "% · " +
          (track
            ? "With soundtrack"
            : "Silent • add the Reel audio in Instagram");
      if (encoder.encodeQueueSize > (smallScreen ? 3 : 10))
        await encoder.flush();
      else if (j % 10 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    await encoder.flush();
    if (err) throw err;
    mux.finalize();
    if (cancelled) {
      $("busy").close();
      return;
    }
    if (savedURL) URL.revokeObjectURL(savedURL);
    shareFile = new File([target.buffer], "Reelcut.mp4", { type: "video/mp4" });
    savedURL = URL.createObjectURL(shareFile);
    try {
      $("shareVideo").hidden = !(
        navigator.share && navigator.canShare?.({ files: [shareFile] })
      );
    } catch {}
    $("download").href = savedURL;
    $("download").hidden = false;
    $("status").textContent = "Your MP4 is ready";
    $("detail").textContent =
      (target.buffer.byteLength / 1e6).toFixed(1) +
      " MB · " +
      (track ? "Soundtrack included" : "Silent · add the sound in Instagram") +
      " · " +
      "Sample shots remaining · " +
      media.filter((m) => !m.url).length;
  } catch (e) {
    $("status").textContent = "Export stopped";
    $("detail").textContent =
      err?.message || e.message || "Try Chrome or Edge.";
  } finally {
    if (encoder && encoder.state !== "closed") encoder.close();
    $("progress").hidden = true;
    $("cancel").textContent = "Close";
    jump(f, started);
  }
}
