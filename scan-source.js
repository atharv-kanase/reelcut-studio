import {
  Input,
  MP4,
  QTFF,
  WEBM,
  BlobSource,
  CanvasSink,
  EncodedPacketSink,
} from "mediabunny";

// Reelcut forces a video keyframe at every shot boundary. Reuse those
// encoded frames rather than rendering the entire project for a second time.
export async function splitExport(file, boundaries, fps, library, signal) {
  const input = new Input({ source: new BlobSource(file), formats: [MP4] });
  try {
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    const videoConfig = await video.getDecoderConfig();
    const audioConfig = audio && (await audio.getDecoderConfig());
    if (!videoConfig?.description) throw Error("Missing video configuration");
    const sound = [];
    if (audio)
      for await (const packet of new EncodedPacketSink(audio).packets()) {
        signal.throwIfAborted();
        sound.push(packet);
      }
    const files = [];
    let frame = 0,
      soundIndex = 0,
      mux,
      target,
      session;
    const us = (t) => Math.round(t * 1e6);
    for await (const packet of new EncodedPacketSink(video).packets()) {
      signal.throwIfAborted();
      const start = boundaries[files.length],
        end = boundaries[files.length + 1];
      if (frame === start) {
        if (packet.type !== "key") throw Error("Missing cut keyframe");
        target = new library.ArrayBufferTarget();
        const hasAudio =
          audioConfig &&
          soundIndex < sound.length &&
          sound[soundIndex].timestamp < end / fps;
        mux = new library.Muxer({
          target,
          video: {
            codec: "avc",
            width: videoConfig.codedWidth,
            height: videoConfig.codedHeight,
            frameRate: fps,
          },
          ...(hasAudio
            ? {
                audio: {
                  codec: "aac",
                  numberOfChannels: audioConfig.numberOfChannels,
                  sampleRate: audioConfig.sampleRate,
                },
              }
            : {}),
          firstTimestampBehavior: "offset",
          fastStart: "in-memory",
        });
        if (hasAudio) {
          // Keep complete AAC packets in order, each in just one clip.
          // The closest packet boundary can differ by a fraction of a frame.
          const origin = sound[soundIndex].timestamp;
          const duration = us((end - start) / fps);
          let first = true;
          while (
            soundIndex < sound.length &&
            sound[soundIndex].timestamp < end / fps
          ) {
            const p = sound[soundIndex++],
              time = us(p.timestamp - origin);
            if (time >= duration) continue;
            mux.addAudioChunkRaw(
              p.data,
              "key",
              time,
              Math.min(us(p.duration), duration - time),
              first ? { decoderConfig: audioConfig } : undefined,
            );
            first = false;
          }
        }
        session = packet.timestamp;
      }
      if (
        !mux ||
        Math.abs((packet.timestamp - session) * fps - (frame - start)) > 0.5
      )
        throw Error("Unexpected frame order");
      const n = frame - start;
      mux.addVideoChunkRaw(
        packet.data,
        packet.type,
        us(n / fps),
        us((n + 1) / fps) - us(n / fps),
        n === 0 ? { decoderConfig: videoConfig } : undefined,
      );
      frame++;
      if (frame === end) {
        mux.finalize();
        const number = String(files.length + 1).padStart(
          String(boundaries.length - 1).length,
          "0",
        );
        files.push(
          new File([target.buffer], "Reelcut-" + number + ".mp4", {
            type: "video/mp4",
          }),
        );
        mux = null;
      }
    }
    if (frame !== boundaries.at(-1) || files.length !== boundaries.length - 1)
      throw Error("Incomplete video");
    return files;
  } finally {
    input.dispose();
  }
}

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
