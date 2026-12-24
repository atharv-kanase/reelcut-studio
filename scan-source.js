import { Input, MP4, QTFF, WEBM, BlobSource, CanvasSink } from "mediabunny";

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
