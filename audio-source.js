import {
  Output,
  AdtsOutputFormat,
  AudioBufferSource,
  BufferTarget,
  canEncodeAudio,
} from "mediabunny";
import { registerAacEncoder } from "@mediabunny/aac-encoder";
import { packetWriter } from "./audio-packets.mjs";
export async function muxTrack(mux, buffer, report = () => {}) {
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
  const writer = packetWriter(mux, buffer.duration, report);
  const source = new AudioBufferSource({
    codec: "aac",
    bitrate: 160000,
    onEncodedPacket: writer.write,
  });
  output.addAudioTrack(source);
  await output.start();
  await source.add(buffer);
  source.close();
  await output.finalize();
  if (!writer.count)
    throw Error("The audio encoder returned no playable samples.");
}
