// Convert seconds to the MP4 writer's microseconds. Some AAC encoders emit
// a priming packet before sample zero with the only copy of the decoder config.
export function packetWriter(mux, duration, report) {
  let description,
    written = 0;
  return {
    get count() {
      return written;
    },
    write(packet, meta) {
      description ??= meta?.decoderConfig?.description;
      const end = Math.round((packet.timestamp + packet.duration) * 1e6);
      const start = Math.max(0, Math.round(packet.timestamp * 1e6));
      if (end <= start) return;
      const config =
        written === 0
          ? {
              decoderConfig: {
                codec: "mp4a.40.2",
                sampleRate: 48000,
                numberOfChannels: 2,
                description: description || new Uint8Array([17, 144]),
              },
            }
          : undefined;
      mux.addAudioChunkRaw(packet.data, "key", start, end - start, config);
      written++;
      report(Math.min(1, end / (duration * 1e6)));
    },
  };
}
