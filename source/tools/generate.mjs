import { compile, solve, step, afloat } from "../src/rules.js";
import { writeFileSync } from "node:fs";
const [,, kind, seed, secs, lo, hi] = process.argv;
let r = Number(seed) * 7919 + 1; const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647), int = (n) => Math.floor(rnd() * n);
const KINDS = { first: { size: [4, 5], boats: 1, wood: 0, kelp: 0, max: 2 }, solo: { size: [5, 6], boats: 1, wood: 0, kelp: 0, max: 3 }, pair: { size: [5, 6], boats: 2, wood: 0, kelp: 0, max: 3 }, wood: { size: [5, 6], boats: 1, wood: [1, 3], kelp: 0, max: 3 }, pairwood: { size: [5, 6], boats: 2, wood: [1, 2], kelp: 0, max: 3 }, kelp: { size: [5, 7], boats: [1, 2], wood: [0, 1], kelp: [1, 3], max: 3 }, trio: { size: [5, 7], boats: 3, wood: [0, 1], kelp: [0, 2], max: 3 } };
const K = KINDS[kind], pick = (v) => Array.isArray(v) ? v[0] + int(v[1] - v[0] + 1) : v;
const best = [], end = Date.now() + secs * 1000; let tried = 0;
function make() {
  const w = pick(K.size), h = pick(K.size);
  // Hills: a few peaks with sloping sides plus some loose rocks, so it reads as an island.
  const peaks = Array.from({ length: 1 + int(3) }, () => [int(w), int(h), 2 + int(3)]);
  const g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    let v = 0; for (const [px, py, t] of peaks) v = Math.max(v, t - (Math.abs(px - x) + Math.abs(py - y)) * (1 + (rnd() < .3)));
    if (rnd() < .16) v += rnd() < .6 ? 1 : 2; if (rnd() < .1) v = 0;
    return Math.max(0, Math.min(4, v)); }));
  const cells = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] < K.max) cells.push([x, y]);
  const nb = pick(K.boats), nw = pick(K.wood), nk = pick(K.kelp); if (cells.length < 10) return null;
  const take = () => cells.splice(int(cells.length), 1)[0];
  const goals = Array.from({ length: nb }, take), starts = Array.from({ length: nb }, take), wood = Array.from({ length: nw }, take), kelp = Array.from({ length: nk }, take);
  return { rows: g.map((q) => q.join("")), boats: starts.map((s, i) => [...s, ...goals[i]]), wood, kelp, tide: int(K.max + 1), max: K.max };
}
const len = (l) => { const s = solve(compile(l), undefined, 25000); return s ? s.path.length : 99; };
while (Date.now() < end) {
  const l = make(); if (!l) continue; tried++;
  const c = compile(l), s = solve(c, undefined, 25000); if (!s || s.path.length < +lo || s.path.length > +hi) continue;
  const n = s.path.length, tides = s.path.filter((m) => m === "up" || m === "down").length;
  // How often one thing sits aground while another sails: the idea the game is about.
  let st = c.start, held = 0; for (const m of s.path) { const t = step(c, st, m); if (m.length === 1 && t.at.some((_, i) => !afloat(c, st, i))) held++; st = t; }
  let turns = 0; for (let i = 1; i < n; i++) if ((s.path[i].length > 1) !== (s.path[i - 1].length > 1)) turns++;
  const score = turns * 1.5 + held * 2 - Math.log2(s.ways) * 2.5 - l.rows.length * l.rows[0].length * .16;
  if (best.length >= 12 && score <= best.at(-1).score) continue;
  // Every piece of wood, and every kelp bed, has to matter.
  if (l.wood.some((_, i) => len({ ...l, wood: l.wood.filter((_, j) => j !== i) }) <= n) && l.wood.length) { if (l.wood.some((_, i) => len({ ...l, wood: l.wood.filter((_, j) => j !== i) }) === n)) continue; }
  if (l.kelp.some((_, i) => len({ ...l, kelp: l.kelp.filter((_, j) => j !== i) }) === n)) continue;
  best.push({ score: +score.toFixed(1), n, tides, turns, held, ways: s.ways, states: s.seen, path: s.path.join(" "), level: l });
  best.sort((a, b) => b.score - a.score); best.length = Math.min(best.length, 12);
}
writeFileSync(`/tmp/gen-${kind}-${lo}-${hi}.json`, JSON.stringify(best)); console.log(kind, lo, hi, "tried", tried, "kept", best.length, "top", best.slice(0, 4).map((b) => `${b.score}/${b.n}/w${b.ways}`).join("  "));
