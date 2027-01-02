/**
 * core/events.js — a tiny synchronous event bus.
 *
 * The game modules never import each other directly for notifications;
 * they emit on the bus. That keeps the dependency graph a tree and makes
 * it possible to test a module by subscribing to what it emits.
 */

export const EVENTS = {
  // lifecycle
  ENGINE_READY: 'engine:ready',
  ENGINE_RESIZE: 'engine:resize',
  LOOP_TICK: 'loop:tick',
  LOOP_SPEED: 'loop:speed',

  // game flow
  GAME_START: 'game:start',
  GAME_PAUSE: 'game:pause',
  GAME_RESUME: 'game:resume',
  GAME_OVER: 'game:over',
  GAME_WIN: 'game:win',
  WAVE_START: 'wave:start',
  WAVE_END: 'wave:end',
  WAVE_COUNTDOWN: 'wave:countdown',

  // combat
  ENEMY_SPAWN: 'enemy:spawn',
  ENEMY_HIT: 'enemy:hit',
  ENEMY_DIED: 'enemy:died',
  ENEMY_ESCAPED: 'enemy:escaped',
  BOSS_SPAWN: 'boss:spawn',
  BOSS_DIED: 'boss:died',
  TOWER_FIRE: 'tower:fire',
  TOWER_BUILT: 'tower:built',
  TOWER_UPGRADED: 'tower:upgraded',
  TOWER_SOLD: 'tower:sold',
  PROJECTILE_HIT: 'projectile:hit',
  EXPLOSION: 'fx:explosion',

  // meta
  GOLD_CHANGED: 'gold:changed',
  LIVES_CHANGED: 'lives:changed',
  ABILITY_USED: 'ability:used',
  TOAST: 'ui:toast',
  SAVE_WRITTEN: 'save:written',
  SAVE_LOADED: 'save:loaded',
};

export class EventBus {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this._listeners = new Map();
    this._once = new Set();
    this._muted = new Set();
    this._history = [];
    this._historyLimit = 200;
  }

  on(type, handler) {
    if (typeof handler !== 'function') throw new TypeError('handler must be a function');
    let set = this._listeners.get(type);
    if (!set) { set = new Set(); this._listeners.set(type, set); }
    set.add(handler);
    return () => this.off(type, handler);
  }

  once(type, handler) {
    const wrapper = (...args) => { this.off(type, wrapper); handler(...args); };
    this._once.add(wrapper);
    return this.on(type, wrapper);
  }

  off(type, handler) {
    const set = this._listeners.get(type);
    if (!set) return false;
    const removed = set.delete(handler);
    if (set.size === 0) this._listeners.delete(type);
    return removed;
  }

  emit(type, payload) {
    if (this._muted.has(type)) return;
    if (this._history.length >= this._historyLimit) this._history.shift();
    this._history.push({ type, payload, at: performance.now() });
    const set = this._listeners.get(type);
    if (!set) return;
    for (const handler of Array.from(set)) {
      try {
        handler(payload, type);
      } catch (err) {
        // a broken listener must never take the frame down
        console.error('[events] listener failed for', type, err);
      }
    }
  }

  /** batch several emits so a single failure cannot stop the rest */
  emitAll(list) {
    for (const [type, payload] of list) this.emit(type, payload);
  }

  mute(type) { this._muted.add(type); }
  unmute(type) { this._muted.delete(type); }

  clear() {
    this._listeners.clear();
    this._once.clear();
    this._muted.clear();
    this._history.length = 0;
  }

  listenerCount(type) {
    const set = this._listeners.get(type);
    return set ? set.size : 0;
  }

  recent(limit = 20) {
    return this._history.slice(-limit);
  }

  /** wait for one event, with a timeout that rejects */
  waitFor(type, timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
      let timer = null;
      const off = this.once(type, (payload) => {
        if (timer) clearTimeout(timer);
        resolve(payload);
      });
      if (timeoutMs > 0) {
        timer = setTimeout(() => { off(); reject(new Error(`timeout waiting for ${type}`)); }, timeoutMs);
      }
    });
  }
}

/** the shared bus instance every module talks to */
export const bus = new EventBus();

export default bus;
