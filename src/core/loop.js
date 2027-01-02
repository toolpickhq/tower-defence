/**
 * core/loop.js — one place that owns time.
 *
 * The loop runs a fixed-step simulation (60 Hz by default) and renders at
 * display rate. Game speed (1x / 1.5x / 2x) scales how many simulation
 * steps a frame is allowed to run, never the step size, so physics and
 * cooldowns behave identically at every speed.
 */

import { bus, EVENTS } from './events.js';

export const SPEEDS = [1, 1.5, 2];

export class Loop {
  constructor({ step = 1 / 60, maxCatchUp = 5, onUpdate, onRender } = {}) {
    this.step = step;
    this.maxCatchUp = maxCatchUp;
    this.onUpdate = onUpdate || (() => {});
    this.onRender = onRender || (() => {});

    this.running = false;
    this.paused = false;
    this.speed = 1;
    this.accumulator = 0;
    this.lastTime = 0;
    this.elapsed = 0;       // simulated seconds
    this.frameCount = 0;
    this.simSteps = 0;

    this._raf = null;
    this._fpsWindow = [];
    this.fps = 60;

    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.running) return this;
    this.running = true;
    this.lastTime = performance.now();
    this._raf = requestAnimationFrame(this._tick);
    return this;
  }

  stop() {
    this.running = false;
    if (this._raf != null) cancelAnimationFrame(this._raf);
    this._raf = null;
    return this;
  }

  pause() {
    if (this.paused) return this;
    this.paused = true;
    bus.emit(EVENTS.GAME_PAUSE, { elapsed: this.elapsed });
    return this;
  }

  resume() {
    if (!this.paused) return this;
    this.paused = false;
    this.lastTime = performance.now();
    this.accumulator = 0;
    bus.emit(EVENTS.GAME_RESUME, { elapsed: this.elapsed });
    return this;
  }

  togglePause() { return this.paused ? this.resume() : this.pause(); }

  setSpeed(speed) {
    const next = SPEEDS.includes(speed) ? speed : 1;
    this.speed = next;
    bus.emit(EVENTS.LOOP_SPEED, { speed: next });
    return next;
  }

  cycleSpeed() {
    const i = SPEEDS.indexOf(this.speed);
    return this.setSpeed(SPEEDS[(i + 1) % SPEEDS.length]);
  }

  _tick(now) {
    if (!this.running) return;
    this._raf = requestAnimationFrame(this._tick);

    const rawDelta = (now - this.lastTime) / 1000;
    this.lastTime = now;

    // a backgrounded tab can hand back seconds of delta; clamp it so the
    // simulation does not lurch when the player returns
    const delta = Math.min(rawDelta, 0.25);

    this._trackFps(rawDelta);
    this.frameCount++;

    if (!this.paused) {
      this.accumulator += delta * this.speed;
      const maxSteps = this.maxCatchUp * Math.max(1, Math.round(this.speed));
      let steps = 0;
      while (this.accumulator >= this.step && steps < maxSteps) {
        this.onUpdate(this.step, this.elapsed);
        this.elapsed += this.step;
        this.accumulator -= this.step;
        this.simSteps++;
        steps++;
      }
      if (steps === maxSteps) this.accumulator = 0; // drop the backlog rather than spiral
    }

    this.onRender(delta, this.elapsed);
    bus.emit(EVENTS.LOOP_TICK, { delta, elapsed: this.elapsed, fps: this.fps });
  }

  _trackFps(delta) {
    if (delta <= 0) return;
    this._fpsWindow.push(1 / delta);
    if (this._fpsWindow.length > 45) this._fpsWindow.shift();
    let sum = 0;
    for (const v of this._fpsWindow) sum += v;
    this.fps = sum / this._fpsWindow.length;
  }

  /** run `seconds` of simulation immediately — used by tests and replays */
  fastForward(seconds) {
    const steps = Math.round(seconds / this.step);
    for (let i = 0; i < steps; i++) {
      this.onUpdate(this.step, this.elapsed);
      this.elapsed += this.step;
      this.simSteps++;
    }
    return steps;
  }
}

export default Loop;
