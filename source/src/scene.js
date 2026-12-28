// Draws a level as a layered paper island standing in water.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const STEP = 0.46; // height of one terrace
const surface = (tide) => tide * STEP - 0.15;
export const LAYERS = ["#a98466", "#e6bf88", "#a3b36a", "#5f8f68", "#f1e6d2"];
export const LANTERNS = ["#ff6a3d", "#ffd23f", "#d7a6ff"];
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** Outline the cells where test(x, y) is true, as rounded shapes with holes. */
function outline(w, h, test, inset, radius) {
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && test(x, y);
  const next = new Map(), add = (ax, ay, bx, by) => { const k = `${ax},${ay}`; if (!next.has(k)) next.set(k, []); next.get(k).push([bx, by]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!on(x, y)) continue;
    if (!on(x, y - 1)) add(x, y, x + 1, y);
    if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!on(x - 1, y)) add(x, y + 1, x, y);
  }
  const loops = [];
  while (next.size) {
    const first = next.keys().next().value, start = first.split(",").map(Number), pts = [start];
    let at = start, dir = null;
    for (;;) {
      const k = at.join(","), outs = next.get(k);
      // Where two cells only touch at a corner, turn right so they stay two pieces.
      let i = 0;
      if (outs.length > 1 && dir) i = outs.findIndex(([x, y]) => dir[0] * (y - at[1]) - dir[1] * (x - at[0]) > 0);
      const to = outs.splice(Math.max(0, i), 1)[0];
      if (!outs.length) next.delete(k);
      dir = [to[0] - at[0], to[1] - at[1]];
      at = to;
      if (at[0] === start[0] && at[1] === start[1]) break;
      pts.push(at);
    }
    // Keep corners only, then move them inward and round them.
    const n = pts.length, corners = pts.map((p, i) => ({ p, a: pts[(i + n - 1) % n], b: pts[(i + 1) % n] })).filter(({ p, a, b }) => (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]));
    const moved = corners.map(({ p, a, b }) => {
      // Sides on the edge of the board stay flush with it.
      const rim = (q, r) => (q[0] === r[0] && (q[0] === 0 || q[0] === w)) || (q[1] === r[1] && (q[1] === 0 || q[1] === h)) ? 0 : inset;
      const d1 = [Math.sign(p[0] - a[0]) * rim(a, p), Math.sign(p[1] - a[1]) * rim(a, p)], d2 = [Math.sign(b[0] - p[0]) * rim(p, b), Math.sign(b[1] - p[1]) * rim(p, b)];
      return Object.assign([p[0] - d1[1] - d2[1], p[1] + d1[0] + d2[0]], { edge: rim(a, p) === 0 && rim(p, b) === 0 });
    });
    const m = moved.length, path = [];
    let area = 0;
    for (let i = 0; i < m; i++) {
      const a = moved[(i + m - 1) % m], p = moved[i], b = moved[(i + 1) % m];
      area += p[0] * b[1] - b[0] * p[1];
      const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), r = Math.min(p.edge ? 0.22 : radius, la / 2, lb / 2);
      const s = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r], e = [p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r];
      for (let j = 0; j <= 7; j++) { const t = j / 7, u = 1 - t; path.push(new THREE.Vector2(u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1])); }
    }
    loops.push({ path, area });
  }
  const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i].y > p.y) !== (poly[j].y > p.y) && p.x < (poly[j].x - poly[i].x) * (p.y - poly[i].y) / (poly[j].y - poly[i].y) + poly[i].x) c = !c; return c; };
  const shapes = loops.filter((l) => l.area > 0).map((l) => new THREE.Shape(l.path));
  for (const l of loops.filter((q) => q.area < 0)) {
    const owner = shapes.filter((s) => inside(l.path[0], s.getPoints())).sort((a, b) => THREE.ShapeUtils.area(a.getPoints()) - THREE.ShapeUtils.area(b.getPoints()))[0];
    owner?.holes.push(new THREE.Path(l.path));
  }
  return shapes;
}

const WATER_VERT = `varying vec2 vP; varying vec3 vW; void main(){ vP=position.xz; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const WATER_FRAG = `
precision highp float;
varying vec2 vP; varying vec3 vW;
uniform sampler2D uGround; uniform vec2 uSize; uniform float uSurface, uTime, uStep; uniform vec3 uShallow, uDeep, uFoam, uGlint; uniform vec3 uLamp[3]; uniform vec3 uLampColor[3];
float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float ground(vec2 c){ return texture2D(uGround,(c+.5)/uSize).r*255.*uStep; }
void main(){
  vec2 p=vP, cell=floor(p); float shore=9.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 c=cell+vec2(x,y); if(c.x<0.||c.y<0.||c.x>=uSize.x||c.y>=uSize.y) continue;
    if(ground(c)<uSurface) continue;
    vec2 d=abs(p-c-.5)-.30; shore=min(shore,length(max(d,0.))-.16);
  }
  float depth=0.; vec2 q=p-.5, f=fract(q), b=floor(q); f=smoothstep(.34,.66,f);
  #define D(o) max(0.,uSurface-ground(clamp(b+o,vec2(0.),uSize-1.)))
  depth=mix(mix(D(vec2(0,0)),D(vec2(1,0)),f.x),mix(D(vec2(0,1)),D(vec2(1,1)),f.x),f.y);
  float n=noise(p*2.2+vec2(uTime*.22,uTime*.13)), n2=noise(p*3.1-vec2(uTime*.17,-uTime*.21));
  vec3 col=mix(uShallow,uDeep,smoothstep(.1,1.5,depth+(n-.5)*.25));
  float line=abs(n-n2); col+=uGlint*smoothstep(.035,.0,line)*.30;
  float wob=(noise(p*5.+uTime*.3)-.5)*.07;
  float foam=smoothstep(.075,.045,shore+wob)+.45*smoothstep(.03,.0,abs(shore+wob-.17-.035*sin(uTime*1.1)));
  col=mix(col,uFoam,clamp(foam,0.,1.)*.85);
  for(int i=0;i<3;i++){ float d=length(vW.xz-uLamp[i].xz); col+=uLampColor[i]*(.34*exp(-d*d*2.6)+.10*exp(-d*1.4)*(.6+.8*n)); }
  gl_FragColor=vec4(col, mix(.6,.86,smoothstep(0.,1.4,depth))+clamp(foam,0.,1.)*.3);
  #include <colorspace_fragment>
}`;

function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** A folded paper boat, bow towards +x. */
function hullGeometry() {
  const L = 0.36, B = 0.19, H = 0.17, k = 0.2, v = [], tri = (...p) => p.forEach((q) => v.push(...q));
  const bow = [L, H + 0.07, 0], stern = [-L, H + 0.07, 0], kb = [k, 0, 0], ks = [-k, 0, 0];
  for (const s of [1, -1]) {
    const m = [0, H, B * s], q = (a, b, c) => (s > 0 ? tri(a, b, c) : tri(a, c, b));
    q(kb, bow, m); q(ks, kb, m); q(stern, ks, m);
    const inner = [0, 0.06, 0.0]; q(m, bow, inner); q(stern, m, inner);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return g;
}

export class Scene {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(24, 1, 1, 80);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 1.5);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02;
    const cam = this.sun.shadow.camera; cam.left = cam.bottom = -6; cam.right = cam.top = 6; cam.far = 40;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.glow = glowTexture(); this.hull = hullGeometry(); this.hull.scale(1.22, 1.15, 1.22); this.board = null; this.time = 0; this.anim = null; this.party = 0; this.nudge = [0, 0];
    this.pad = { top: 90, bottom: 190, left: 20, right: 20 };
  }

  light({ sky, ground, sun, power, angle, shallow, deep }) {
    this.hemi.color.set(sky); this.hemi.groundColor.set(ground); this.sun.color.set(sun); this.sun.intensity = power; this.sunAngle = angle;
    this.sun.position.set(Math.cos(angle) * 9, 8.5, Math.sin(angle) * 9);
    this.waterColors = { shallow, deep };
  }

  load(c, state) {
    if (this.board) { this.scene.remove(this.board); this.board.traverse((o) => { if (o.geometry && o.geometry !== this.hull) o.geometry.dispose(); o.material?.dispose?.(); }); }
    const g = (this.board = new THREE.Group()); this.c = c; this.state = state; this.anim = null; this.party = 0;
    g.position.set(-c.w / 2, 0, -c.h / 2); this.scene.add(g);
    const at = (x, y) => c.ground[y * c.w + x];
    const paper = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...extra });
    // Terraces, one paper sheet per level. The sea bed is the bottom sheet.
    for (let k = 0; k <= 4; k++) {
      const shapes = outline(c.w, c.h, (x, y) => k === 0 || at(x, y) >= k, 0.045, 0.3);
      if (!shapes.length) continue;
      const depth = k === 0 ? 0.5 : STEP;
      const geo = new THREE.ExtrudeGeometry(shapes, { depth: depth - 0.03, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelOffset: -0.025, bevelSegments: 2, curveSegments: 1 });
      geo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(geo, paper(LAYERS[k], { side: THREE.DoubleSide })); m.position.y = k * STEP - 0.03; m.castShadow = m.receiveShadow = true; g.add(m);
    }
    // Faint cell marks, so distances are easy to count.
    const marks = []; for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const y0 = at(x, y) * STEP + 0.006; for (const [a, b] of [[x + 1, y], [x, y + 1]]) if (a < c.w && b < c.h && at(a, b) === at(x, y)) a > x ? marks.push(a, y0, y + 0.3, a, y0, y + 0.7) : marks.push(x + 0.3, y0, b, x + 0.7, y0, b); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(marks, 3));
    g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2b2233, transparent: true, opacity: 0.2 })));
    this.addWater(g, c); this.addProps(g, c, paper);
    this.addMoorings(g, c); this.kelp = [...c.kelp].map((p, i) => this.addKelp(g, c, p, i));
    this.things = state.at.map((p, i) => (i < c.boats ? this.makeBoat(g, i) : this.makeWood(g, i)));
    this.level = state.tide; this.pos = state.at.map((p) => [p % c.w, (p / c.w) | 0]);
    this.resize();
  }

  addWater(g, c) {
    const data = new Uint8Array(c.w * c.h * 4); c.ground.forEach((v, i) => { data[i * 4] = v; data[i * 4 + 3] = 255; });
    const tex = new THREE.DataTexture(data, c.w, c.h); tex.needsUpdate = true;
    const { shallow, deep } = this.waterColors, col = (v) => new THREE.Color(v);
    this.uniforms = { uGround: { value: tex }, uSize: { value: new THREE.Vector2(c.w, c.h) }, uSurface: { value: 0 }, uTime: { value: 0 }, uStep: { value: STEP }, uShallow: { value: col(shallow) }, uDeep: { value: col(deep) }, uFoam: { value: col("#fff6e6") }, uGlint: { value: col("#cfeee6") },
      uLamp: { value: [0, 1, 2].map(() => new THREE.Vector3(99, 0, 99)) }, uLampColor: { value: [0, 1, 2].map((i) => col(LANTERNS[i])) } };
    const shape = outline(c.w, c.h, () => true, 0.045, 0.3)[0], geo = new THREE.ShapeGeometry(shape); geo.rotateX(Math.PI / 2);
    this.water = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, transparent: true, side: THREE.DoubleSide, depthWrite: false })); this.water.renderOrder = 2; g.add(this.water);
    const pts = shape.getPoints(), v = [], idx = [];
    pts.forEach((p, i) => { v.push(p.x, 0, p.y, p.x, 1, p.y); const j = (i + 1) % pts.length; idx.push(i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1); });
    const side = new THREE.BufferGeometry(); side.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); side.setIndex(idx);
    this.sides = new THREE.Mesh(side, new THREE.MeshBasicMaterial({ color: deep, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); this.sides.renderOrder = 1; this.sides.position.set(-0.006 * c.w, 0, -0.006 * c.h); this.sides.scale.set(1.012, 1, 1.012); g.add(this.sides);
  }

  /** Trees and a lighthouse stand only on ground the tide never reaches. */
  addProps(g, c, paper) {
    const dry = c.ground.map((v, i) => [v, i]).filter(([v]) => v >= c.max), top = Math.max(0, ...dry.map(([v]) => v)), goalSet = new Set(c.goals);
    const spots = dry.filter(([, i]) => !goalSet.has(i)), house = spots.filter(([v]) => v === top).sort((a, b) => hash(a[1]) - hash(b[1]))[0];
    const green = [], trunk = []; this.beam = null;
    for (const [v, i] of spots) {
      const x = i % c.w + 0.5, z = ((i / c.w) | 0) + 0.5, y = v * STEP;
      if (house && i === house[1]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.62, 14), paper("#fbf4e8")), band = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.142, 0.14, 14), paper("#d9583b")), lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 10), new THREE.MeshBasicMaterial({ color: "#ffe9a8" })), roof = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.13, 14), paper("#d9583b"));
        tower.position.set(x, y + 0.31, z); band.position.set(x, y + 0.3, z); lamp.position.set(x, y + 0.68, z); roof.position.set(x, y + 0.8, z);
        for (const m of [tower, band, roof]) m.castShadow = true; g.add(tower, band, lamp, roof); this.sprite(g, "#ffe9a8", 0.9, x, y + 0.68, z);
        continue;
      }
      const n = hash(i + 3) < 0.25 ? 0 : 1 + Math.floor(hash(i) * 2.6);
      for (let j = 0; j < n; j++) {
        const s = 0.75 + hash(i * 7 + j) * 0.5, px = x + (hash(i * 3 + j * 5) - 0.5) * 0.5, pz = z + (hash(i * 5 + j * 9) - 0.5) * 0.5;
        for (const [r, h, o] of [[0.15, 0.24, 0.2], [0.11, 0.2, 0.34]]) { const q = new THREE.ConeGeometry(r * s, h * s, 7); q.translate(px, y + o * s, pz); green.push(q); }
        const t = new THREE.CylinderGeometry(0.02, 0.025, 0.12, 5); t.translate(px, y + 0.05, pz); trunk.push(t);
      }
    }
    for (const [list, color] of [[green, "#2f6456"], [trunk, "#6b4a3a"]]) if (list.length) { const m = new THREE.Mesh(mergeGeometries(list), paper(color, { flatShading: true })); m.castShadow = m.receiveShadow = true; g.add(m); }
  }

  sprite(g, color, size, x, y, z) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.8 })); s.scale.setScalar(size); s.position.set(x, y, z); s.renderOrder = 4; g.add(s);
    return s;
  }

  /** A mooring: one to three rings on the ground, matching the bands on its boat's lantern, and a column of light. */
  addMoorings(g, c) {
    this.moorings = c.goals.map((p, i) => {
      const x = p % c.w + 0.5, z = ((p / c.w) | 0) + 0.5, y = c.ground[p] * STEP, group = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: LANTERNS[i] });
      for (let r = 0; r <= i; r++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36 - r * 0.1, 0.022, 6, 40), mat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; ring.renderOrder = 3; group.add(ring); }
      const geo = new THREE.CylinderGeometry(0.36, 0.36, 1, 32, 1, true), alpha = [], uv = geo.attributes.uv; for (let q = 0; q < uv.count; q++) alpha.push(1, 1, 1, uv.getY(q) > 0.5 ? 0 : 0.55);
      geo.setAttribute("color", new THREE.Float32BufferAttribute(alpha, 4));
      const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: LANTERNS[i], vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending })); beam.position.y = 0.5; beam.renderOrder = 3;
      const buoy = new THREE.Group(); group.children.filter((m) => m !== beam).slice().forEach((m) => { const r = m.clone(); r.material = new THREE.MeshBasicMaterial({ color: LANTERNS[i], transparent: true }); r.renderOrder = 5; buoy.add(r);
        // A faint copy shows through hills, so a mooring behind one is never lost.
        const ghost = m.clone(); ghost.material = new THREE.MeshBasicMaterial({ color: LANTERNS[i], transparent: true, opacity: 0.4, depthTest: false }); ghost.renderOrder = 6; group.add(ghost); }); buoy.position.set(x, y, z); g.add(buoy);
      group.add(beam); group.position.set(x, y, z); g.add(group);
      return { group, buoy, beam, ground: c.ground[p] };
    });
  }

  addKelp(g, c, p, n) {
    const x = p % c.w + 0.5, z = ((p / c.w) | 0) + 0.5, y = c.ground[p] * STEP, group = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: "#1f7a52", roughness: 0.8, side: THREE.DoubleSide });
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + n, r = 0.07 + 0.3 * Math.sqrt(hash(i + n * 13)), blade = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 1, 1, 4).translate(0, 0.5, 0), mat);
      const q = blade.geometry.attributes.position; for (let j = 0; j < q.count; j++) { const t = q.getY(j); q.setX(j, q.getX(j) * (1 - t * 0.75)); q.setZ(j, Math.sin(t * 3 + i) * 0.05); }
      blade.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); blade.rotation.y = a; blade.castShadow = true; group.add(blade);
    }
    group.position.set(x, y, z); g.add(group);
    return { group, ground: c.ground[p] };
  }

  makeBoat(g, i) {
    const o = new THREE.Group(), body = new THREE.Group(), color = LANTERNS[i];
    const hull = new THREE.Mesh(this.hull, new THREE.MeshStandardMaterial({ color: "#fff8ec", roughness: 0.85, side: THREE.DoubleSide, flatShading: true })); hull.castShadow = true; body.add(hull);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 14), new THREE.MeshBasicMaterial({ color })); lamp.scale.y = 1.12; lamp.position.y = 0.33; body.add(lamp);
    const ghost = lamp.clone(); ghost.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.38, depthTest: false }); ghost.renderOrder = 6; body.add(ghost);
    const dark = new THREE.MeshStandardMaterial({ color: "#3a2430", roughness: 1 });
    for (const y of [0.165, 0.495]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 14), dark); cap.position.y = y; body.add(cap); }
    for (let r = 0; r <= i; r++) { const dy = (r - i / 2) * 0.085, band = new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(0.156 ** 2 - (dy / 1.12) ** 2), 0.008, 6, 26), dark); band.rotation.x = Math.PI / 2; band.position.y = 0.33 + dy; body.add(band); }
    o.add(body); const glow = this.sprite(o, color, 1.15, 0, 0.34, 0); g.add(o);
    return { o, body, glow, yaw: 0.35 - i * 0.7, target: 0.35 - i * 0.7, tilt: 0, phase: i * 2.1, draft: 0.06, boat: true };
  }

  makeWood(g, i) {
    const o = new THREE.Group(), body = new THREE.Group(), bark = new THREE.MeshStandardMaterial({ color: "#8a5a3c", roughness: 1 }), cut = new THREE.MeshStandardMaterial({ color: "#e2b98a", roughness: 1 });
    [[-0.13, 0.66, 0.1], [0.12, 0.74, 0.115], [0, 0.58, 0.09]].forEach(([z, l, r], j) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 11), [bark, cut, cut]); m.rotation.z = Math.PI / 2; m.position.set(j === 2 ? 0.03 : 0, j === 2 ? 0.27 : r, z); m.castShadow = m.receiveShadow = true; body.add(m); });
    o.add(body); o.rotation.y = 0.35; g.add(o);
    return { o, body, yaw: 0.35 + hash(i) * 0.6, target: 0.35 + hash(i) * 0.6, tilt: 0, phase: i * 1.7, draft: 0.09 };
  }

  /** Animate from the current state to the next. Resolves when things have come to rest. */
  play(next, move) {
    this.finish();
    const c = this.c, from = this.pos.map((p) => p.slice()), to = next.at.map((p) => [p % c.w, (p / c.w) | 0]);
    const far = Math.max(0, ...to.map((p, i) => Math.abs(p[0] - from[i][0]) + Math.abs(p[1] - from[i][1])));
    const wind = move && move.length === 1, time = wind ? 0.2 + far * 0.1 : 0.55;
    if (wind) { const yaw = { N: Math.PI / 2, E: 0, S: -Math.PI / 2, W: Math.PI }[move]; to.forEach((p, i) => { if (p[0] !== from[i][0] || p[1] !== from[i][1]) { const t = this.things[i], turn = this.things[i].boat ? 2 * Math.PI : Math.PI; t.target = yaw + Math.round((t.yaw - yaw) / turn) * turn; } }); }
    return new Promise((done) => { this.anim = { from, to, tideFrom: this.level, tideTo: next.tide, far, wind, time, t: 0, done, next }; });
  }

  finish() { const a = this.anim; if (!a) return; this.anim = null; this.pos = a.to; this.level = a.tideTo; this.state = a.next; a.done(); }

  resize() {
    const el = this.renderer.domElement, W = el.clientWidth || 1, H = el.clientHeight || 1; this.renderer.setSize(W, H, false); this.camera.aspect = W / H;
    if (!this.c) return;
    // Fit the board's corners inside the space the controls leave free.
    const { w, h } = this.c, dir = new THREE.Vector3(-0.2, 1.12, 0.98).normalize(), P = this.pad, cam = this.camera; cam.clearViewOffset();
    let lo = 5, hi = 70;
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2; cam.position.copy(dir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const x of [-w / 2, w / 2]) for (const z of [-h / 2, h / 2]) for (const y of [-0.5, 1.5]) { const v = new THREE.Vector3(x, y, z).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      this.box = [x0, x1, y0, y1]; if ((x1 - x0) / 2 * W > W - P.left - P.right || (y1 - y0) / 2 * H > H - P.top - P.bottom) lo = d; else hi = d;
    }
    const [x0, x1, y0, y1] = this.box, cx = (x0 + x1) / 4 * W, cy = -(y0 + y1) / 4 * H;
    cam.setViewOffset(W, H, cx - (P.left - P.right) / 2, cy - (P.top - P.bottom) / 2, W, H); this.home = cam.position.clone();
  }

  update(dt) {
    this.time += dt; const T = this.time, c = this.c; if (!c) return;
    let level = this.level, pos = this.pos;
    if (this.anim) {
      const a = this.anim; a.t += dt; const u = Math.min(1, a.t / a.time);
      if (a.wind) { const gone = (0.6 * ease(u) + 0.4 * u) * a.far; pos = a.from.map((p, i) => { const dx = a.to[i][0] - p[0], dy = a.to[i][1] - p[1], len = Math.abs(dx) + Math.abs(dy); if (!len) return p; const k = Math.min(1, gone / len); return [p[0] + dx * k, p[1] + dy * k]; }); }
      else level = a.tideFrom + (a.tideTo - a.tideFrom) * ease(u);
      if (u >= 1) { this.finish(); level = this.level; pos = this.pos; }
    }
    const top = surface(level), uni = this.uniforms; uni.uSurface.value = top; uni.uTime.value = T;
    this.water.position.y = top; this.water.visible = top > 0.002; this.sides.visible = this.water.visible; this.sides.scale.y = Math.max(0.001, top);
    this.things.forEach((t, i) => {
      const [x, y] = pos[i], cx = Math.round(x), cy = Math.round(y), ground = c.ground[cy * c.w + cx] * STEP, float = top - t.draft, up = float > ground + 0.01, k = Math.min(1, dt * 9);
      const bob = up ? Math.sin(T * 1.9 + t.phase) * 0.018 : 0, lift = this.party * (t.boat ? 1 : 0);
      t.o.position.set(x + 0.5, Math.max(ground, float) + bob, y + 0.5);
      t.yaw += (t.target - t.yaw) * k; t.tilt += ((up ? Math.sin(T * 1.5 + t.phase) * 0.05 : t.boat ? 0.17 : 0) - t.tilt) * k; t.body.rotation.set(t.tilt, t.yaw, up ? Math.sin(T * 1.2 + t.phase * 2) * 0.035 : 0);
      if (t.boat) { t.glow.scale.setScalar(1.15 + Math.sin(T * 5 + t.phase) * 0.03 + lift * 0.9); uni.uLamp.value[i].set(x + 0.5 - c.w / 2, 0, y + 0.5 - c.h / 2); }
    });
    for (let i = this.things.length; i < 3; i++) uni.uLamp.value[i].set(99, 0, 99);
    for (let i = c.boats; i < 3; i++) uni.uLamp.value[i].set(99, 0, 99);
    for (const m of this.moorings) { const reach = Math.max(0.35, top - m.ground * STEP + 0.3); m.beam.scale.y = reach; m.beam.position.y = reach / 2; m.buoy.visible = top > m.ground * STEP; m.buoy.position.y = top + 0.012; m.beam.material.opacity = 0.75 + 0.2 * Math.sin(T * 2.2); }
    for (const [i, k] of this.kelp.entries()) { const wet = top - k.ground * STEP, tall = Math.max(0.13, Math.min(0.95, wet + 0.09)); k.group.scale.y += (tall - k.group.scale.y) * Math.min(1, dt * 8); k.group.children.forEach((b, j) => { b.rotation.x = wet > 0 ? Math.sin(T * 1.3 + j + i) * 0.16 : 0.9; }); }
    this.camera.position.copy(this.home); this.camera.position.x += Math.sin(T * 0.21) * 0.12 + this.nudge[0]; this.camera.position.y += Math.sin(T * 0.17) * 0.06; this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
  }
}
