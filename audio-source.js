import {
  Output,
  AdtsOutputFormat,
  AudioBufferSource,
  BufferTarget,
  canEncodeAudio,
} from "mediabunny";
import { registerAacEncoder } from "@mediabunny/aac-encoder";
export async function muxTrack(mux, buffer) {
  if (
    !(await canEncodeAudio("aac", {
      numberOfChannels: 2,
      sampleRate: 48000,
      bitrate: 160000,
    }))
  )
    registerAacEncoder();
  const output = new Output({
    target: new BufferTarget(),
    format: new AdtsOutputFormat(),
  });
  let first = true;
  const source = new AudioBufferSource({
    codec: "aac",
    bitrate: 160000,
    onEncodedPacket: (packet, meta) => {
      const config = first
        ? {
            decoderConfig: {
              codec: "mp4a.40.2",
              sampleRate: 48000,
              numberOfChannels: 2,
              description:
                meta?.decoderConfig?.description || new Uint8Array([17, 144]),
            },
          }
        : undefined;
      first = false;
      mux.addAudioChunkRaw(
        packet.data,
        "key",
        Math.round(packet.timestamp * 1e6),
        Math.round(packet.duration * 1e6),
        config,
      );
    },
  });
  output.addAudioTrack(source);
  await output.start();
  await source.add(buffer);
  source.close();
  await output.finalize();
}
