import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { compile, solve } from "../src/rules.js";
const hand = [
  { name: "Offshore", say: "The wind moves whatever floats. Bring the lantern boat to its ring.", level: { rows: ["33233", "32112", "20003", "30202", "33222"], boats: [[1, 2, 3, 3]], tide: 1, max: 2 } },
];
const plan = [
  [0, ["first-2-3", 1], "High water", "Raise the tide to float over low ground. Lower it to set a boat down."], [0, ["first-4-5", 2], ["Sandbar", "Two doors"]], [0, ["solo-5-6", 1], "The long way"], [0, ["solo-7-8", 1], "Ledge"], [0, ["solo-9-11", 1], "Lighthouse stairs"],
  [1, ["pair-4-6", 1], "Company", "One wind moves both. A boat that sits on dry ground stays where it is."], [1, ["pair-7-8", 2], ["After you", "Wait here"]], [1, ["pair-9-10", 1], "Passing place"], [1, ["pair-11-12", 1], "Tide table"], [1, ["pair-13-15", 1], "Old friends"],
  [2, ["wood-4-6", 1], "Flotsam", "Driftwood floats too. It can be in the way, or be something to stop against."], [2, ["wood-7-9", 2], ["Something to lean on", "Doorstop"]], [2, ["pairwood-8-10", 1], "Crowded bay"], [2, ["wood-10-12", 1], "Raft"], [2, ["pairwood-11-14", 1], "Spring tide"],
  [3, ["kelp-4-6", 1], "Soft landing", "Kelp catches anything that drifts into it."], [3, ["kelp-7-8", 2], ["Tangle", "Green harbour"]], [3, ["kelp-9-11", 1], "Snag"], [3, ["kelp-12-14", 1], "The meadow"],
  [4, ["trio-6-8", 2], ["Procession", "Three bells"], "Three lanterns, one wind."], [4, ["trio-9-11", 1], "Regatta"], [4, ["trio-12-14", 2], ["Neap", "King tide"]], [4, ["trio-15-18", 1], "Lantern tide"],
];
const out = [], used = new Set();
for (const h of hand) out.push({ chapter: 0, ...h });
for (const [chapter, [file, count], names, say] of plan) {
  const f = `/tmp/gen-${file}.json`; if (!existsSync(f)) { console.log("missing", file); continue; }
  const list = JSON.parse(readFileSync(f)).map((b) => { const c = compile(b.level), dry = c.ground.filter((v) => v >= c.max).length / c.ground.length, kinds = new Set(c.ground).size, goalLow = c.goals.every((g) => c.ground[g] < c.max);
    const w = c.w, hidden = [...c.start.at, ...c.goals].filter((q) => q + w < c.ground.length && c.ground[q + w] - c.ground[q] >= 2).length;
    return { ...b, dry, look: b.score + kinds * 1.2 - Math.abs(dry - 0.24) * 12 + (goalLow ? 0 : -9) - hidden * 5 }; }).sort((a, b) => b.look - a.look);
  let k = 0; for (const b of list) { const key = b.level.rows.join(); if (used.has(key) || k >= count) continue; used.add(key); out.push({ chapter, name: [names].flat()[k], say: k ? undefined : say, level: b.level }); k++; }
}
const rows = out.map((o) => { const s = solve(compile(o.level)); if (!s) throw new Error(o.name); console.log(o.chapter, o.name, "par", s.path.length, "ways", s.ways, "states", s.seen, o.level.rows.join("/"), s.path.join(" ")); return JSON.stringify({ chapter: o.chapter, name: o.name, say: o.say, par: s.path.length, ...o.level }); });
writeFileSync("src/levels.js", `// Every level was found by tools/generate.mjs and checked by the solver in rules.js. "par" is the proven shortest solution.
export const CHAPTERS = [
  { name: "Wind and tide", sky: "linear-gradient(#3a2f63,#b4546a 55%,#f2a65e)", light: { sky: "#ffd9b8", ground: "#5a3d6b", sun: "#ffc27a", power: 3.1, angle: 2.5, shallow: "#58c0ae", deep: "#1c5f7d" } },
  { name: "Two lanterns", sky: "linear-gradient(#2d2a5c,#8a4a80 55%,#ea8a70)", light: { sky: "#f5c6cf", ground: "#4a3a70", sun: "#ffae86", power: 2.9, angle: 2.3, shallow: "#4fb0b0", deep: "#23537f" } },
  { name: "Driftwood", sky: "linear-gradient(#1f3358,#3f6f8c 55%,#e0b98c)", light: { sky: "#dbe6f0", ground: "#46506f", sun: "#ffe0ae", power: 2.9, angle: 0.8, shallow: "#5fc0b4", deep: "#1d5a78" } },
  { name: "Kelp", sky: "linear-gradient(#17324a,#2c7473 55%,#a9c08a)", light: { sky: "#cdeadd", ground: "#2f5560", sun: "#fff0b8", power: 2.7, angle: 0.6, shallow: "#58c79f", deep: "#14586a" } },
  { name: "Three lanterns", sky: "linear-gradient(#120f2e,#2c2360 55%,#5d3d86)", light: { sky: "#a9b0f0", ground: "#30285e", sun: "#c3c9ff", power: 1.9, angle: 2.2, shallow: "#3c86a8", deep: "#1b2f6b" } },
];
export const LEVELS = [
${rows.map((r) => "  " + r).join(",\n")},
];
`); console.log(rows.length);
