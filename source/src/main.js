import { compile, solve, solved, step } from "./rules.js";
import { LANTERNS, LAYERS, Scene } from "./scene.js";
import { Sound } from "./sound.js";
import { CHAPTERS, LEVELS } from "./levels.js";

const $ = (id) => document.getElementById(id);
const SAVE = "lantern-tide-v1";
const read = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } };
const write = (data) => { try { localStorage.setItem(SAVE, JSON.stringify(data)); } catch { /* Private browsing: play on without saving. */ } };
const KEYS = { ArrowUp: "N", ArrowRight: "E", ArrowDown: "S", ArrowLeft: "W", w: "N", d: "E", s: "S", a: "W", e: "up", q: "down", " ": "up", Shift: "down", PageUp: "up", PageDown: "down" };

class Game {
  constructor() {
    this.scene = new Scene($("view")); this.sound = new Sound(); this.save = read(); this.best = this.save.best || {}; this.queue = []; this.busy = false;
  }

  start() {
    this.buildMap(); this.bind();
    const first = LEVELS.findIndex((_, i) => !this.best[i]);
    this.open(Number.isInteger(this.save.at) && LEVELS[this.save.at] ? this.save.at : Math.max(0, first));
    let last = performance.now();
    const frame = (now) => { if (!this.manual) { this.scene.update(Math.min(0.05, (now - last) / 1000)); requestAnimationFrame(frame); } last = now; };
    requestAnimationFrame(frame);
  }

  open(i) {
    const level = LEVELS[i], chapter = CHAPTERS[level.chapter];
    this.index = i; this.c = compile(level); this.s = this.c.start; this.past = []; this.moves = 0; this.queue = []; this.busy = false; this.done = false; this.tips = 0; this.token = (this.token || 0) + 1;
    this.scene.light(chapter.light); document.body.style.setProperty("--sky", chapter.sky); document.body.dataset.chapter = level.chapter;
    this.scene.load(this.c, this.s); this.sound.voices = 0;
    $("chapter").textContent = chapter.name; $("title").textContent = `${i + 1}. ${level.name}`; $("say").textContent = level.say || "";
    $("won").hidden = true; $("map").hidden = true; this.gauge(); this.count();
    this.save.at = i; this.save.best = this.best; write(this.save);
  }

  /** The tide post: one mark per terrace, in the colour of that terrace. */
  gauge() {
    $("post").replaceChildren(...Array.from({ length: this.c.max + 1 }, (_, k) => { const e = document.createElement("i"); e.style.setProperty("--c", k ? LAYERS[k - 1] : "transparent"); e.className = k <= this.s.tide ? "wet" : ""; if (k === this.s.tide) e.classList.add("now"); return e; }).reverse());
    $("post").setAttribute("aria-label", `Tide ${this.s.tide} of ${this.c.max}`); $("up").disabled = this.s.tide >= this.c.max; $("down").disabled = this.s.tide <= 0;
  }

  count() { $("moves").textContent = this.moves; $("par").textContent = LEVELS[this.index].par; $("undo").disabled = !this.past.length; $("reset").disabled = !this.past.length; }

  push(move) { this.sound.wake(); if (this.done || !$("map").hidden) return; if (this.queue.length < 3) this.queue.push(move); if (!this.busy) this.run(); }

  async run() {
    this.busy = true; const token = this.token;
    while (this.queue.length && !this.done) {
      const move = this.queue.shift(), next = step(this.c, this.s, move);
      if (!next) { this.refuse(move); continue; }
      const before = this.s, home = (s) => this.c.goals.map((g, i) => s.at[i] === g);
      this.past.push(before); this.s = next; this.moves++; this.count(); this.gauge(); $("hint").classList.remove("on"); $("say").textContent = this.tips ? "" : $("say").textContent;
      if (move.length === 1) this.sound.gust(0.35, { E: 1, W: -1 }[move] || 0); else this.sound.tide(move === "up");
      await this.scene.play(next, move); if (token !== this.token) return;
      if (move.length === 1) this.sound.knock();
      const was = home(before), now = home(next); now.forEach((h, i) => { if (h && !was[i]) this.sound.moor(i); }); this.sound.voices = now.filter(Boolean).length;
      if (solved(this.c, next)) this.win();
    }
    this.busy = false;
  }

  refuse(move) { const b = document.querySelector(`[data-move="${move}"]`); b?.classList.remove("no"); void b?.offsetWidth; b?.classList.add("no"); }

  jump(state, moves) {
    this.scene.finish(); this.token++; this.queue = []; this.busy = false; this.s = state; this.moves = moves;
    this.scene.play(state, null); this.scene.finish(); this.gauge(); this.count(); this.sound.voices = this.c.goals.filter((g, i) => state.at[i] === g).length; this.stranded(false);
  }
  undo() { if (this.done) this.reopen(); if (this.past.length) this.jump(this.past.pop(), this.moves - 1); this.count(); }
  reset() { if (this.done) this.reopen(); if (this.past.length) { this.past = []; this.jump(this.c.start, 0); } }
  reopen() { this.done = false; this.scene.party = 0; $("won").hidden = true; }

  /** The next move of a shortest way home from here, worked out on the spot. */
  hint() {
    if (this.done || this.busy) return; this.sound.wake(); this.tips++;
    const way = solve(this.c, this.s, 400000); if (!way) { this.stranded(true); return; }
    const words = { N: "Wind away from you", S: "Wind towards you", E: "Wind to the right", W: "Wind to the left", up: "Raise the tide", down: "Lower the tide" };
    const n = way.path.length; $("say").textContent = `${words[way.path[0]]}. ${n === 1 ? "That's the last move." : `Home is ${n} moves away.`}`; document.querySelector(`[data-move="${way.path[0]}"]`)?.classList.add("show"); setTimeout(() => document.querySelectorAll(".show").forEach((b) => b.classList.remove("show")), 1800);
  }
  stranded(on) { $("say").textContent = on ? "There's no way home from here. Undo a few moves." : LEVELS[this.index].say || ""; }

  win() {
    this.done = true; this.queue = []; this.scene.party = 1; this.sound.home(); const { par } = LEVELS[this.index], old = this.best[this.index];
    if (!old || this.moves < old) this.best[this.index] = this.moves; this.save.best = this.best; write(this.save); this.buildMap();
    const last = this.index === LEVELS.length - 1, all = LEVELS.every((_, i) => this.best[i]);
    $("won-title").textContent = all && last ? "Every lantern is home" : this.c.boats === 1 ? "Home" : "All home";
    $("won-text").textContent = this.moves === par ? `${this.moves} moves, and there's no shorter way.` : `${this.moves} moves. The shortest way takes ${par}.`;
    $("next").textContent = last ? "See all levels" : "Next level"; setTimeout(() => { if (this.done) { $("won").hidden = false; $("next").focus({ preventScroll: true }); } }, 700);
  }
  next() { if (this.index < LEVELS.length - 1) this.open(this.index + 1); else this.showMap(); }

  buildMap() {
    $("levels").replaceChildren(...CHAPTERS.map((ch, k) => {
      const box = document.createElement("section"), h = document.createElement("h3"), row = document.createElement("div"); h.textContent = ch.name; row.className = "row";
      LEVELS.forEach((l, i) => { if (l.chapter !== k) return; const b = document.createElement("button"), got = this.best[i]; b.textContent = i + 1; b.className = got ? (got <= l.par ? "best" : "ok") : ""; b.setAttribute("aria-label", `Level ${i + 1}, ${l.name}${got ? `, solved in ${got}` : ""}`); b.title = l.name; b.onclick = () => this.open(i); row.append(b); });
      box.append(h, row); return box;
    }));
    $("tally").textContent = `${Object.keys(this.best).length} of ${LEVELS.length} solved. A filled lantern means you found a shortest way.`;
  }
  showMap() { $("map").hidden = false; $("close").focus({ preventScroll: true }); }

  bind() {
    for (const b of document.querySelectorAll("[data-move]")) b.addEventListener("click", () => this.push(b.dataset.move));
    const on = (id, f) => $(id).addEventListener("click", f);
    on("undo", () => this.undo()); on("reset", () => this.reset()); on("hint", () => this.hint()); on("next", () => this.next()); on("again", () => this.reset()); on("open-map", () => this.showMap()); on("close", () => { $("map").hidden = true; });
    on("mute", () => { const live = this.sound.toggle(); $("mute").textContent = live ? "Sound on" : "Sound off"; $("mute").setAttribute("aria-pressed", String(live)); });
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === "Escape") { if ($("map").hidden) this.showMap(); else $("map").hidden = true; return; }
      if (!$("map").hidden) return;
      if (k === "z" || k === "u" || k === "Backspace") { e.preventDefault(); this.undo(); } else if (k === "r") this.reset(); else if (k === "h") this.hint(); else if (k === "n" && this.done) this.next();
      else if (KEYS[k] && !(k === " " && e.target.closest?.("button"))) { e.preventDefault(); this.push(KEYS[k]); }
    });
    // A mouse click must not leave a button focused, or the space bar would press it again instead of raising the tide.
    addEventListener("click", (e) => { if (e.detail) e.target.closest?.("button")?.blur(); });
    // Swipe the island to call a wind.
    let from = null; const view = $("view");
    view.addEventListener("pointerdown", (e) => { from = [e.clientX, e.clientY]; this.sound.wake(); });
    view.addEventListener("pointerup", (e) => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; this.push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "E" : "W") : dy > 0 ? "S" : "N"); });
    const fit = () => { const small = innerWidth < 760; this.scene.pad = small ? { top: 128, bottom: 236, left: 10, right: 10 } : innerHeight < 560 ? { top: 66, bottom: 20, left: 120, right: 210 } : { top: 96, bottom: 70, left: 190, right: 250 }; this.scene.resize(); };
    addEventListener("resize", fit); fit();
  }
}

const game = new Game();
game.start();
// For recording: step the clock by hand.
if (new URLSearchParams(location.search).has("film")) window.film = { game, take: () => { game.manual = true; }, step: (dt) => game.scene.update(dt) };
export { LANTERNS };
