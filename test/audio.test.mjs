import test from "node:test";
import assert from "node:assert/strict";
import { packetWriter } from "../audio-packets.mjs";

for (const priming of [true, false]) {
  test(
    priming
      ? "AAC fallback skips negative priming and retains config"
      : "native AAC begins at zero without dropping a packet",
    () => {
      const packets = [],
        progress = [];
      const writer = packetWriter(
        { addAudioChunkRaw: (...args) => packets.push(args) },
        2048 / 48000,
        (value) => progress.push(value),
      );
      const duration = 1024 / 48000;
      const description = new Uint8Array([17, 144, 12]);
      for (let n = priming ? -1 : 0; n <= 1; n++) {
        writer.write(
          { timestamp: n * duration, duration, data: n },
          n === (priming ? -1 : 0)
            ? { decoderConfig: { description } }
            : undefined,
        );
      }
      assert.equal(writer.count, 2);
      assert.equal(packets[0][4].decoderConfig.description, description);
      assert.equal(packets[1][4], undefined);
      assert.deepEqual(
        packets.map((p) => [p[0], p[2], p[3]]),
        [
          [0, 0, 21333],
          [1, 21333, 21334],
        ],
      );
      assert.equal(progress.at(-1), 1);
    },
  );
}
