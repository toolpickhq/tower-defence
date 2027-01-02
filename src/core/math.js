/**
 * core/math.js — small, dependency-free math helpers used across the game.
 * Everything here is pure: no state, no three.js, no DOM.
 */

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b - a === 0 ? 0 : (v - a) / (b - a));
export const remap = (v, a0, a1, b0, b1) => lerp(b0, b1, clamp01(invLerp(a0, a1, v)));
export const smoothstep = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
export const smootherstep = (t) => { const x = clamp01(t); return x * x * x * (x * (x * 6 - 15) + 10); };

/** frame-rate independent exponential smoothing */
export const damp = (current, target, lambda, dt) => lerp(current, target, 1 - Math.exp(-lambda * dt));

export const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const round = (v, step = 1) => Math.round(v / step) * step;
export const floorTo = (v, step = 1) => Math.floor(v / step) * step;

export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
export const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));
export const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);

/** shortest signed angular difference, in radians, from a to b */
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** rotate `from` toward `to` by at most `maxStep` radians */
export function turnToward(from, to, maxStep) {
  const d = angleDelta(from, to);
  if (Math.abs(d) <= maxStep) return to;
  return from + Math.sign(d) * maxStep;
}

/* ------------------------------------------------------------------ *
 * deterministic randomness
 * ------------------------------------------------------------------ */

/** mulberry32 — tiny, fast, good enough for scatter and decoration */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** a stateful RNG wrapper with the helpers the game actually needs */
export class Rng {
  constructor(seed = Date.now()) {
    this.seed = seed >>> 0;
    this._next = mulberry32(this.seed);
  }
  next() { return this._next(); }
  range(min, max) { return min + this._next() * (max - min); }
  int(min, max) { return Math.floor(this.range(min, max + 1)); }
  chance(p) { return this._next() < p; }
  pick(list) { return list[Math.floor(this._next() * list.length)]; }
  sign() { return this._next() < 0.5 ? -1 : 1; }
  /** weighted pick: [{ weight, ... }] */
  weighted(list) {
    let total = 0;
    for (const item of list) total += item.weight || 0;
    let roll = this._next() * total;
    for (const item of list) {
      roll -= item.weight || 0;
      if (roll <= 0) return item;
    }
    return list[list.length - 1];
  }
  shuffle(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this._next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  /** reseed so a replay of the same wave behaves identically */
  reseed(seed) { this.seed = seed >>> 0; this._next = mulberry32(this.seed); return this; }
}

/* ------------------------------------------------------------------ *
 * value noise / fbm — used by the terrain generator
 * ------------------------------------------------------------------ */

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function valueNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = smoothstep(xf), v = smoothstep(yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

export function fbm(x, y, octaves = 4, lacunarity = 2.03, gain = 0.5) {
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(x * freq, y * freq) * amp;
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}

export function ridge(x, y, octaves = 3) {
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(valueNoise(x * freq, y * freq) * 2 - 1);
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.11;
  }
  return sum / norm;
}

/* ------------------------------------------------------------------ *
 * geometry helpers
 * ------------------------------------------------------------------ */

/** squared distance from point p to segment ab — used for road proximity */
export function distToSegmentSq(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist2(px, py, ax, ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = clamp01(t);
  const cx = ax + dx * t, cy = ay + dy * t;
  return dist2(px, py, cx, cy);
}

export function distToPolyline(px, py, points) {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const d = distToSegmentSq(px, py, a[0], a[1], b[0], b[1]);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** does segment ab intersect circle (cx, cy, r)? */
export function segmentHitsCircle(ax, ay, bx, by, cx, cy, r) {
  return distToSegmentSq(cx, cy, ax, ay, bx, by) <= r * r;
}

export function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/* ------------------------------------------------------------------ *
 * formatting
 * ------------------------------------------------------------------ */

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** render a number with Arabic-Indic digits, the way the UI shows it */
export function toArabicDigits(value) {
  return String(value).replace(/[0-9]/g, (d) => AR_DIGITS[+d]);
}

export function formatNumber(value, arabic = true) {
  const n = Math.max(0, Math.floor(value || 0));
  const grouped = n.toLocaleString('en-US');
  return arabic ? toArabicDigits(grouped) : grouped;
}

export function formatPercent(value, arabic = true) {
  const pct = Math.round(clamp01(value) * 100);
  return arabic ? `${toArabicDigits(pct)}٪` : `${pct}%`;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/** short labels for cooldowns: 0.4 -> "٠٫٤", 12 -> "١٢" */
export function formatCooldown(seconds, arabic = true) {
  const v = Math.max(0, seconds);
  const text = v >= 10 ? String(Math.ceil(v)) : v.toFixed(1).replace(/\.0$/, '');
  return arabic ? toArabicDigits(text.replace('.', '٫')) : text;
}

/* ------------------------------------------------------------------ *
 * misc
 * ------------------------------------------------------------------ */

export function chance(p, rng = Math.random) { return rng() < p; }

export function pickOne(list, rng = Math.random) { return list[Math.floor(rng() * list.length)]; }

export function arraySum(list, fn = (v) => v) {
  let total = 0;
  for (const item of list) total += fn(item);
  return total;
}

export function uniqueBy(list, keyFn) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const key = keyFn(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/** map a value from a range to 0..1 with soft shoulders */
export function falloff(distance, radius, power = 2) {
  const t = clamp01(1 - distance / radius);
  return Math.pow(t, power);
}

/** simple spring for camera shake and recoil */
export class Spring {
  constructor(value = 0, stiffness = 120, damping = 14) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }
  set(target) { this.target = target; return this; }
  kick(amount) { this.velocity += amount; return this; }
  update(dt) {
    const force = (this.target - this.value) * this.stiffness;
    this.velocity += force * dt;
    this.velocity *= Math.exp(-this.damping * dt);
    this.value += this.velocity * dt;
    return this.value;
  }
}
