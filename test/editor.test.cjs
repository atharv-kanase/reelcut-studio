const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm");
const context = vm.createContext({ $: () => ({}) });
for (const f of ["render", "analyze"])
  vm.runInContext(fs.readFileSync("public/" + f + ".js", "utf8"), context);
const run = (s) => vm.runInContext(s, context);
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
