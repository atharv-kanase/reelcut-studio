const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm");
const context = vm.createContext({ $: () => ({}) });
for (const f of ["render", "match", "composition", "analyze"])
  vm.runInContext(fs.readFileSync("public/" + f + ".js", "utf8"), context);
const run = (s) => vm.runInContext(s, context);
test("letterboxed source keeps its inner 4:3 picture inside the outer 9:16 canvas", () => {
  const w = 576,
    h = 1024;
  const data = new Uint8Array(w * h * 4);
  data.fill(127, 296 * w * 4, 728 * w * 4);
  const bounds = context.matteBounds(data, w, h);
  assert.equal(bounds.y, 296);
  assert.equal(bounds.x, 0);
  const target = vm.createContext({
    sourceFrame: { x: 0, y: 296, w: 576, h: 432, width: w, height: h },
    $: () => ({ value: "source" }),
  });
  vm.runInContext(fs.readFileSync("public/composition.js", "utf8"), target);
  for (const width of [720, 1080]) {
    const p = target.pictureRect({ width, height: (width * 16) / 9 });
    assert.equal(p.h, (width * 3) / 4);
    assert.equal(p.y, (width * 296) / 576);
  }
  data.fill(120);
  assert.equal(context.matteBounds(data, w, h).y, 0);
});
test("profile requires independent cuts, aspect and dark interval", () => {
  const frames = new Set([
    198, 275, 282, 296, 304, 359, 365, 380, 387, 394, 399, 420, 469,
  ]);
  const rows = Array.from({ length: 542 }, (_, frame) => ({
    frame,
    light: frame >= 420 && frame < 469 ? 4 : 96,
    score: frames.has(frame) ? 0.3 : 0,
  }));
  const box = { w: 576, h: 432 };
  assert.equal(context.isLiving(rows, 542, box), true);
  assert.equal(context.isLiving(rows, 542, { w: 576, h: 1024 }), false);
  assert.equal(
    context.isLiving(
      rows.map((r) => ({ ...r, light: 80 })),
      542,
      box,
    ),
    false,
  );
  assert.equal(
    context.isLiving(
      rows.map((r) => ({ ...r, score: 0 })),
      542,
      box,
    ),
    false,
  );
  assert.equal(run("livingCuts.length"), 13);
  assert.equal(run("livingLines.length"), 9);
  assert.equal(run("livingLines.filter(([a,b])=>a<=263&&263<b).length"), 2);
});
test("stepped motion holds the same five frames across the city sequence", () => {
  const vm2 = vm.createContext({
    effects: ["template"],
    applied: () => ({ step: { offset: 1, every: 5 } }),
  });
  vm.runInContext(
    fs.readFileSync("public/render.js", "utf8") + "\nstarts=[304]",
    vm2,
  );
  assert.deepEqual(
    [304, 305, 306, 309, 310, 314, 315].map((f) => vm2.shotFrame(f, 0)),
    [0, 1, 1, 1, 6, 6, 11],
  );
});
test("sample frame coverage and title card", () => {
  assert.equal(run("starts.length"), 13);
  assert.equal(run("endFrame"), 542);
  assert.equal(run("indexFor(420)"), -1);
  assert.equal(run("indexFor(467)"), -1);
  assert.equal(run("indexFor(468)"), 12);
  assert.equal(run("starts.reduce((a,b,i)=>a+len(i),0)+finale-black"), 542);
});
test("hard cuts detected and slow changes ignored", () => {
  const colors = [
    ...Array(25).fill(20),
    ...Array(60).fill(190),
    ...Array(25).fill(100),
  ];
  let last,
    rows = colors.map((light, frame) => {
      const sig = context.signature([light, light, light, 255]);
      let score = last ? context.measure(last, sig) : 0;
      last = sig;
      return { frame, light, score };
    });
  assert.deepEqual(
    Array.from(context.cutsAt(rows, 110, 1), (r) => r.frame),
    [0, 25, 85],
  );
  assert.equal(
    context.cutsAt(
      rows.map((v) => ({ ...v, score: 0.008 })),
      110,
      1,
    ).length,
    1,
  );
});
test("slight OCR differences coalesce, short distinct titles stay separate", () => {
  assert.ok(context.similarText("The way of victory", "the way of vir"));
  assert.ok(!context.similarText("Start", "Stop"));
});
test("hold on a shorter video does not seek beyond duration", () => {
  assert.ok(run("sourceTime({start:0,duration:1.25},180,0)") < 1.25);
});
test("detected edits without a black title card cover every frame", () => {
  const c = vm.createContext({});
  vm.runInContext(fs.readFileSync("public/render.js", "utf8"), c);
  assert.equal(
    vm.runInContext("black=finale=endFrame=24; starts=[0,12];indexFor(23)", c),
    1,
  );
});
test("one-frame flash and fade keep measured intensity on either side of cuts", () => {
  const values = [
    ...Array(12).fill(110),
    255,
    190,
    150,
    ...Array(10).fill(110),
    80,
    40,
    0,
    40,
    80,
    ...Array(12).fill(110),
  ];
  const rows = values.map((light, frame) => ({
    frame,
    light,
    score: Math.abs(light - (values[frame - 1] ?? light)) / 255,
  }));
  const cuts = context.cutsAt(rows, rows.length, 1);
  assert.deepEqual(
    Array.from(cuts, (c) => [c.frame, c.fx]),
    [
      [0, "cut"],
      [12, "flash"],
      [values.indexOf(0), "fade"],
    ],
  );
  assert.equal(context.interpolateKeys(cuts[1].lightKeys, 0)[1], 1);
  for (const t of [-1, 1])
    assert.ok(
      Math.abs(context.interpolateKeys(cuts[2].lightKeys, t)[1] - 70 / 110) <
        0.001,
    );
});
test("an extended black title card stays separate", () => {
  const rows = [
    ...Array(20).fill(110),
    ...Array(15).fill(0),
    ...Array(20).fill(130),
  ].map((light, frame) => ({
    frame,
    light,
    score: [20, 35].includes(frame) ? 0.6 : 0,
  }));
  assert.deepEqual(
    Array.from(context.cutsAt(rows, 55, 1), (c) => c.frame),
    [0, 20, 35],
  );
});
test("motion follows coherent shifts and ignores still or featureless frames", () => {
  const plane = (offset) =>
    Uint8Array.from({ length: 80 * 72 }, (_, i) =>
      Math.floor(
        127 +
          100 * Math.sin((i - offset) * 0.26) * Math.cos((i - offset) * 0.86),
      ),
    );
  const track = (step) =>
    [0, 1, 2, 3].map((n) => ({
      plane: plane(n * step),
      light: 120,
      frame: n * 3,
    }));
  const path = context.motionPath(track(2), 0, 1);
  assert.match(path.label, /Pan/);
  const a = context.framing(path, 0, 720, 1280),
    b = context.framing(path, 9, 720, 1280);
  assert.ok(b.x - a.x > 44);
  assert.equal(a.z, b.z);
  assert.equal(context.motionPath(track(0), 0, 1), undefined);
  assert.equal(
    context.cameraStep(new Uint8Array(5760), new Uint8Array(5760), 1),
    undefined,
  );
});
test("opening and ending fades stop affecting full-brightness frames", () => {
  const rows = [0, 20, 40, 70, 90, 90, 90, 70, 40, 20, 0].map(
    (light, frame) => ({ light, frame }),
  );
  const keys = [
    ...context.edgeFade(rows, false),
    ...context.edgeFade(rows, true),
  ];
  assert.deepEqual(
    [0, 5, 10].map((t) => context.interpolateKeys(keys, t)[1]),
    [1, 0, 1],
  );
});
test("monochrome needs luminance detail and no color", () => {
  const pixels = new Uint8Array(80 * 72 * 4);
  assert.equal(context.sampleMotion(pixels).mono, false);
  for (let i = 0; i < pixels.length; i += 8) pixels.fill(210, i, i + 3);
  assert.equal(context.sampleMotion(pixels).mono, true);
  for (let i = 0; i < pixels.length; i += 8) pixels[i] = 40;
  assert.equal(context.sampleMotion(pixels).mono, false);
});
