/**
 * towers/turrets.js — a placed tower: model, aim, cooldown and firing.
 *
 * The runtime never applies damage itself. It emits TOWER_FIRE with the
 * shot description and the projectile/combat modules decide what happens,
 * which keeps damage rules in one place.
 */

import * as THREE from 'three';
import { bus, EVENTS } from '../core/events.js';
import { TOWER_LEVELS } from '../core/config.js';
import { buildTowerModel } from './models.js';
import { pickTarget, policyFor } from './targeting.js';
import { turnToward } from '../core/math.js';

let nextTowerId = 1;

export class Tower {
  constructor(def, x, z, { y = 0, scale = 1.6, level = 1 } = {}) {
    this.id = nextTowerId++;
    this.def = def;
    this.x = x;
    this.z = z;
    this.y = y;
    this.level = Math.max(1, Math.min(TOWER_LEVELS.maxLevel, level));
    this.cooldown = 0;
    this.aim = 0;
    this.targetId = null;
    this.policy = policyFor(def);
    this.kills = 0;
    this.damageDealt = 0;

    this.model = buildTowerModel(def, scale);
    this.model.position.set(x, y, z);
    this.turret = this.model.userData.turret;
    this.muzzle = this.model.userData.muzzle;
  }

  /* ---------------- stats, derived from the def and the level ---------------- */

  get damage() {
    const g = TOWER_LEVELS.damageGrowth;
    return this.def.damage * (1 + g * (this.level - 1));
  }

  get range() {
    const g = TOWER_LEVELS.rangeGrowth;
    return this.def.range * (1 + g * (this.level - 1));
  }

  get fireInterval() {
    const g = TOWER_LEVELS.rateGrowth;
    return Math.max(0.04, this.def.rate * (1 + g * (this.level - 1)));
  }

  get upgradeCost() {
    return Math.round(this.def.cost * (0.7 + TOWER_LEVELS.costGrowth * this.level));
  }

  get sellValue() {
    return Math.round(this.def.cost * 0.6 * this.level);
  }

  get maxed() {
    return this.level >= TOWER_LEVELS.maxLevel;
  }

  /* ---------------- behaviour ---------------- */

  upgrade() {
    if (this.maxed) return false;
    this.level++;
    this.model.scale.setScalar(1.6 + (this.level - 1) * 0.06);
    bus.emit(EVENTS.TOWER_UPGRADED, { tower: this, level: this.level });
    return true;
  }

  /** point the turret at a world position */
  aimAt(x, z, dt) {
    const target = Math.atan2(x - this.x, z - this.z);
    this.aim = turnToward(this.aim, target, dt * 7);
    if (this.turret) this.turret.rotation.y = this.aim;
  }

  muzzleWorld() {
    const v = new THREE.Vector3();
    if (this.muzzle) {
      this.muzzle.getWorldPosition(v);
    } else {
      v.set(this.x, this.y + 1.4, this.z);
    }
    return v;
  }

  /**
   * @param {number} dt
   * @param {Array} enemies
   * @param {object} ctx { rateMultiplier, blindCheck }
   */
  update(dt, enemies, ctx = {}) {
    const rate = ctx.rateMultiplier || 1;
    this.cooldown -= dt * rate;

    const target = pickTarget(this, enemies, this.policy);
    this.targetId = target ? target.id : null;

    if (target) {
      this.aimAt(target.x, target.z, dt);
      if (this.cooldown <= 0) {
        this.cooldown = this.fireInterval;
        const muzzle = this.muzzleWorld();
        bus.emit(EVENTS.TOWER_FIRE, {
          tower: this,
          target,
          muzzle,
          damage: this.damage,
          def: this.def,
        });
      }
    } else if (this.turret) {
      // idle sweep so a tower never looks frozen
      this.aim += dt * 0.25;
      this.turret.rotation.y = this.aim;
    }
  }

  dispose() {
    this.model.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
  }
}
