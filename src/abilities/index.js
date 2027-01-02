/**
 * abilities/index.js — the ten powers on the rail.
 *
 * An ability is data plus one effect function. The manager owns cooldowns,
 * unlock gating by wave and the "ready" state the UI polls.
 */

import { bus, EVENTS } from '../core/events.js';
import { ABILITIES } from '../core/config.js';

export class AbilityManager {
  /**
   * @param {object} hooks {
   *   damageArea(x, z, radius, amount),
   *   slowAll(factor, duration),
   *   healLives(n),
   *   goldMultiplier(factor, duration),
   *   towerRate(factor, duration),
   *   spawnGuardian(duration),
   *   shieldGate(amount),
   *   toast(text)
   * }
   */
  constructor(hooks = {}) {
    this.hooks = hooks;
    this.state = new Map();
    for (const def of ABILITIES) {
      this.state.set(def.key, { def, cooldown: 0, unlocked: false });
    }
  }

  unlockForWave(wave) {
    for (const entry of this.state.values()) {
      if (!entry.unlocked && wave >= entry.def.unlockWave) {
        entry.unlocked = true;
        bus.emit(EVENTS.TOAST, { text: `فتح قدرة: ${entry.def.name}` });
      }
    }
  }

  isReady(key) {
    const entry = this.state.get(key);
    return !!entry && entry.unlocked && entry.cooldown <= 0;
  }

  cooldownLeft(key) {
    const entry = this.state.get(key);
    return entry ? Math.max(0, entry.cooldown) : 0;
  }

  update(dt) {
    for (const entry of this.state.values()) {
      if (entry.cooldown > 0) entry.cooldown = Math.max(0, entry.cooldown - dt);
    }
  }

  /** fire an ability; returns true when it actually went off */
  use(key, context = {}) {
    const entry = this.state.get(key);
    if (!entry || !entry.unlocked || entry.cooldown > 0) return false;
    const def = entry.def;
    const ok = this._effect(def, context);
    if (!ok) return false;
    entry.cooldown = def.cooldown;
    bus.emit(EVENTS.ABILITY_USED, { key, def, context });
    return true;
  }

  _effect(def, ctx) {
    const h = this.hooks;
    switch (def.key) {
      case 'airstrike':
        h.damageArea?.(ctx.x, ctx.z, def.radius, def.damage);
        return true;
      case 'nuke':
        h.damageArea?.(ctx.x ?? 0, ctx.z ?? 0, def.radius, def.damage);
        return true;
      case 'sandstorm':
        h.slowAll?.(def.slow, def.duration);
        return true;
      case 'freezeAll':
        h.slowAll?.(def.slow, def.duration);
        return true;
      case 'slowTime':
        h.slowAll?.(1 - def.factor, def.duration);
        return true;
      case 'healGate':
        h.healLives?.(def.lives);
        return true;
      case 'goldRush':
        h.goldMultiplier?.(def.multiplier, def.duration);
        return true;
      case 'overcharge':
        h.towerRate?.(1 + def.rate, def.duration);
        return true;
      case 'guardian':
        h.spawnGuardian?.(def.duration, def.damage);
        return true;
      case 'shield':
        h.shieldGate?.(def.absorb);
        return true;
      default:
        return false;
    }
  }

  /** what the rail renders */
  list() {
    return Array.from(this.state.values()).map((entry) => ({
      key: entry.def.key,
      name: entry.def.name,
      color: entry.def.color,
      icon: entry.def.icon,
      unlocked: entry.unlocked,
      ready: entry.unlocked && entry.cooldown <= 0,
      cooldown: entry.cooldown,
      cooldownPct: entry.cooldown > 0 ? entry.cooldown / entry.def.cooldown : 0,
      unlockWave: entry.def.unlockWave,
    }));
  }

  reset() {
    for (const entry of this.state.values()) {
      entry.cooldown = 0;
      entry.unlocked = false;
    }
  }
}

export default AbilityManager;
