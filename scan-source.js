import { Input, MP4, QTFF, WEBM, BlobSource, CanvasSink } from "mediabunny";

// Keep just one decoder open per shot. CanvasSink handles rotation, variable
// frame rates and keyframe dependencies when a clip starts partway through.
export async function* decodeShot(file, times) {
  const input = new Input({
    source: new BlobSource(file),
    formats: [MP4, QTFF, WEBM],
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return;
    const sink = new CanvasSink(track, { poolSize: 2 });
    const origin = await track.getFirstTimestamp();
    for await (const sample of sink.canvasesAtTimestamps(
      times.map((t) => t + origin),
    )) {
      if (!sample) return;
      yield sample.canvas;
    }
  } finally {
    input.dispose();
  }
}

// Decode in presentation order. Playback callbacks can skip a short transition
// when the browser is busy or the source outruns the display refresh rate.
export async function scan(file, width, height, visit) {
  const input = new Input({
    source: new BlobSource(file),
    formats: [MP4, QTFF, WEBM],
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return;
    const sink = new CanvasSink(track, {
      width,
      height,
      fit: "fill",
      poolSize: 2,
    });
    let first;
    for await (const { timestamp, canvas } of sink.canvases()) {
      first ??= timestamp;
      if (!visit(timestamp - first, canvas)) break;
    }
  } finally {
    input.dispose();
  }
}
