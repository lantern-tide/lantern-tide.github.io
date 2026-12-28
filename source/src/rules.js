// The whole puzzle: boats and driftwood on a terraced sea bed. Wind slides whatever floats; the tide decides what floats.
// Level: { rows: ["0123"], kelp: [[x,y]], boats: [[x,y,goalX,goalY]], wood: [[x,y]], tide, max }
export const MOVES = ["N", "E", "S", "W", "up", "down"];
const DIR = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

export function compile(level) {
  const h = level.rows.length, w = level.rows[0].length;
  const ground = level.rows.flatMap((r) => [...r].map(Number));
  const kelp = new Set((level.kelp || []).map(([x, y]) => y * w + x));
  const boats = level.boats.length;
  const goals = level.boats.map((b) => b[3] * w + b[2]);
  const start = { tide: level.tide, at: [...level.boats.map((b) => b[1] * w + b[0]), ...(level.wood || []).map(([x, y]) => y * w + x)] };
  return { w, h, ground, kelp, boats, goals, start, max: level.max };
}

export const afloat = (c, s, i) => s.tide > c.ground[s.at[i]];
export const solved = (c, s) => c.goals.every((g, i) => s.at[i] === g);

/** The state after a move, or null when nothing changes. */
export function step(c, s, move) {
  if (move === "up") return s.tide < c.max ? { tide: s.tide + 1, at: s.at } : null;
  if (move === "down") return s.tide > 0 ? { tide: s.tide - 1, at: s.at } : null;
  const [dx, dy] = DIR[move];
  const at = s.at.slice(), taken = new Set(at);
  const order = at.map((_, i) => i).sort((a, b) => (at[b] % c.w - at[a] % c.w) * dx + (((at[b] / c.w) | 0) - ((at[a] / c.w) | 0)) * dy);
  let moved = false;
  for (const i of order) {
    let p = at[i];
    if (s.tide <= c.ground[p]) continue;
    taken.delete(p);
    for (;;) {
      const x = p % c.w + dx, y = ((p / c.w) | 0) + dy, q = y * c.w + x;
      if (x < 0 || y < 0 || x >= c.w || y >= c.h || c.ground[q] >= s.tide || taken.has(q)) break;
      p = q;
      if (c.kelp.has(q)) break;
    }
    if (p !== at[i]) moved = true;
    at[i] = p;
    taken.add(p);
  }
  return moved ? { tide: s.tide, at } : null;
}

/** Driftwood pieces are alike, so two states that only swap them are one. */
export const keyOf = (c, s) => s.tide + ":" + s.at.slice(0, c.boats).join(",") + "|" + s.at.slice(c.boats).sort((a, b) => a - b).join(",");

/** Shortest solution from a state, with counts used to grade levels. */
export function solve(c, from = c.start, limit = 60000) {
  const seen = new Map([[keyOf(c, from), { n: 1 }]]);
  let layer = [{ s: from, path: [] }];
  while (layer.length) {
    const next = [], wins = [];
    for (const { s, path } of layer) {
      for (const m of MOVES) {
        const t = step(c, s, m);
        if (!t) continue;
        const k = keyOf(c, t), old = seen.get(k);
        if (old) { if (old.d === path.length + 1) old.n += seen.get(keyOf(c, s)).n; continue; }
        seen.set(k, { n: seen.get(keyOf(c, s)).n, d: path.length + 1 });
        const node = { s: t, path: [...path, m] };
        if (solved(c, t)) wins.push(node); else next.push(node);
      }
    }
    if (wins.length) return { path: wins[0].path, ways: wins.reduce((n, x) => n + seen.get(keyOf(c, x.s)).n, 0), seen: seen.size };
    if (seen.size > limit) return null;
    layer = next;
  }
  return null;
}
