/**
 * enemies/unit.js — one raider walking the road.
 *
 * Pure state plus a tiny amount of movement logic. Rendering lives in
 * manager.js so a unit can be simulated in tests with no scene at all.
 */

import { bus, EVENTS } from '../core/events.js';
import { clamp01 } from '../core/math.js';

let nextEnemyId = 1;

export class Enemy {
  /**
   * @param {object} def entry from ENEMIES in core/config.js
   * @param {object} opts { hpScale, speedScale, progress, lane }
   */
  constructor(def, opts = {}) {
    this.id = nextEnemyId++;
    this.def = def;
    this.key = def.key;
    this.maxHp = Math.max(1, Math.round(def.hp * (opts.hpScale ?? 1)));
    this.hp = this.maxHp;
    this.baseSpeed = def.speed * (opts.speedScale ?? 1);
    this.speed = this.baseSpeed;
    this.radius = def.radius;
    this.air = !!def.air;
    this.armor = def.armor || 0;
    this.stealth = !!def.stealth;
    this.revealed = !this.stealth;
    this.reward = def.reward;

    this.progress = opts.progress ?? 0;   // 0..1 along the road
    this.distanceTravelled = 0;
    this.x = 0;
    this.z = 0;
    this.y = 0;
    this.lane = opts.lane ?? 0;

    this.dead = false;
    this.escaped = false;
    this.age = 0;

    // status effects
    this.slowTimer = 0;
    this.slowFactor = 1;
    this.burnTimer = 0;
    this.burnDps = 0;
    this.poisonTimer = 0;
    this.poisonDps = 0;
    this.blindTimer = 0;
    this.shield = 0;
  }

  get alive() { return !this.dead && !this.escaped; }

  get hpPct() { return clamp01(this.hp / this.maxHp); }

  /** apply raw damage after armour, returns the amount actually removed */
  applyDamage(amount, source = 'tower') {
    if (!this.alive) return 0;
    const mitigated = amount * (1 - this.armor);
    const before = this.hp;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, mitigated);
      this.shield -= absorbed;
      this.hp -= mitigated - absorbed;
    } else {
      this.hp -= mitigated;
    }
    const dealt = Math.max(0, before - Math.max(0, this.hp));
    bus.emit(EVENTS.ENEMY_HIT, { enemy: this, amount: dealt, source });
    if (this.hp <= 0) this.die(source);
    return dealt;
  }

  die(source = 'tower') {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    bus.emit(EVENTS.ENEMY_DIED, { enemy: this, source });
  }

  escape() {
    if (this.escaped || this.dead) return;
    this.escaped = true;
    bus.emit(EVENTS.ENEMY_ESCAPED, { enemy: this });
  }

  applySlow(factor, duration) {
    this.slowFactor = Math.min(this.slowFactor, 1 - factor);
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  applyBurn(dps, duration) {
    this.burnDps = Math.max(this.burnDps, dps);
    this.burnTimer = Math.max(this.burnTimer, duration);
  }

  applyPoison(dps, duration) {
    this.poisonDps = Math.max(this.poisonDps, dps);
    this.poisonTimer = Math.max(this.poisonTimer, duration);
  }

  applyBlind(duration) {
    this.blindTimer = Math.max(this.blindTimer, duration);
  }

  reveal(duration = 4) {
    this.revealed = true;
    this.revealTimer = duration;
  }

  /**
   * advance along the road.
   * @param {number} dt
   * @param {object} road { length, positionAtDistance(d) }
   */
  update(dt, road) {
    if (!this.alive) return;
    this.age += dt;

    // status timers
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.slowFactor = 1;
    }
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.applyDamage(this.burnDps * dt, 'burn');
      if (!this.alive) return;
    }
    if (this.poisonTimer > 0) {
      this.poisonTimer -= dt;
      this.applyDamage(this.poisonDps * dt, 'poison');
      if (!this.alive) return;
    }
    if (this.blindTimer > 0) this.blindTimer -= dt;
    if (this.revealTimer > 0) {
      this.revealTimer -= dt;
      if (this.revealTimer <= 0 && this.stealth) this.revealed = false;
    }

    const speed = this.baseSpeed * this.slowFactor;
    this.distanceTravelled += speed * dt;
    this.progress = clamp01(this.distanceTravelled / road.length);

    const point = this.air
      ? { x: this.x + speed * dt * 0.6, z: this.z + speed * dt * 0.2 }
      : road.positionAtDistance(this.distanceTravelled);

    this.x = point.x;
    this.z = point.z;
    this.y = point.y ?? 0;

    if (this.progress >= 1) this.escape();
  }
}

export default Enemy;
