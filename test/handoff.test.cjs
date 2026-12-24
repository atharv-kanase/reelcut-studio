const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function editor(name, params = {}) {
  const els = {};
  function $(key) {
    if (!els[key]) {
      const attrs = {};
      els[key] = {
        hidden: true,
        addEventListener() {},
        getAttribute: (k) => attrs[k],
        setAttribute: (k, v) => (attrs[k] = v),
      };
    }
    return els[key];
  }
  const env = vm.createContext({ $, navigator: {}, ...params });
  const run = (src) => vm.runInContext(src, env);
  run(fs.readFileSync("public/" + name + ".js", "utf8"));
  return { env, run, $ };
}
test("separate clips include a title interval without duplicating end boundaries", () => {
  const { env } = editor("handoff");
  const cuts = [0, 24, 72];
  assert.deepEqual(
    [...env.boundariesForExport(cuts, 48, 96)],
    [0, 24, 48, 72, 96],
  );
  assert.deepEqual([...env.boundariesForExport(cuts, 96, 96)], [0, 24, 72, 96]);
  assert.deepEqual(cuts, [0, 24, 72]);
});
test("the picker receives only the requested MP4s, with a download fallback", async () => {
  const master = { name: "Reelcut.mp4" },
    parts = [{ name: "1.mp4" }, { name: "2.mp4" }],
    calls = [];
  const { env, run, $ } = editor("handoff", {
    shareFile: master,
    track: null,
    parts,
  });
  env.showFiles(false);
  assert.equal($("shareVideo").hidden, true);
  assert.equal($("download").hidden, false);
  env.navigator = {
    canShare: ({ files }) => files.length <= 2,
    share: async ({ files }) => calls.push([...files]),
  };
  env.showFiles(false);
  await $("shareVideo").onclick();
  run("cutFiles=parts");
  env.showFiles(true);
  await $("shareVideo").onclick();
  assert.deepEqual(calls, [[master], parts]);
  env.navigator.canShare = () => false;
  env.showFiles(true);
  assert.equal($("shareVideo").hidden, true);
  assert.equal($("clipDownloads").hidden, false);
});
test("cancelling a share keeps the export available without a failure warning", async () => {
  const { env, $ } = editor("handoff", {
    shareFile: { name: "video.mp4" },
    navigator: {
      canShare: () => true,
      share: async () => {
        throw { name: "AbortError" };
      },
    },
  });
  env.showFiles(false);
  await $("shareVideo").onclick();
  assert.equal($("shareError").hidden, true);
  assert.equal($("download").hidden, false);
});
test("draft records shared source once and remembers per-shot framing and audio", () => {
  const file = { name: "clip.mp4" };
  const { env, $ } = editor("draft", {
    snapshot: (name) => ({ name }),
    projectName: "Demo",
    f: 59,
    active: 1,
    document: { querySelector: () => ({ dataset: { tab: "motion" } }) },
    samples: [],
    media: [
      { file, video: true, start: 0.1, zoom: 1 },
      { file, video: true, start: 3, zoom: 2 },
    ],
    audioFile: file,
    gain: 0.7,
    offsetSec: 0.3,
  });
  $("quality").value = "1080";
  $("fades").checked = true;
  const d = env.makeDraft();
  assert.equal(d.files.length, 1);
  assert.equal(d.sound.fileIndex, 0);
  assert.equal(d.clips[1].fileIndex, 0);
  assert.equal(d.clips[1].zoom, 2);
  assert.equal(d.clips[1].start, 3);
  assert.equal(d.playhead, 59);
  assert.equal(d.tab, "motion");
  assert.equal(d.sound.gain, 0.7);
  assert.equal(d.sound.fades, true);
  assert.equal(d.quality, "1080");
});
