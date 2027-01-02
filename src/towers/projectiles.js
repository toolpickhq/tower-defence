/**
 * towers/projectiles.js — everything that flies, plus the impact effects.
 *
 * A single manager owns every projectile so a wave change or a restart can
 * clear the sky in one call. Impact damage is applied through a callback
 * the game supplies, keeping enemy internals out of this module.
 */

import * as THREE from 'three';
import { bus, EVENTS } from '../core/events.js';
import { Rng, dist } from '../core/math.js';

const MAX_PROJECTILES = 900;

export class Projectile {
  constructor(opts) {
    Object.assign(this, {
      kind: 'bullet',
      x: 0, y: 1, z: 0,
      tx: 0, ty: 0, tz: 0,
      speed: 40,
      damage: 10,
      aoe: 0,
      targetId: null,
      life: 3,
      dead: false,
      arc: false,
      color: 0xffd27a,
    }, opts);
    this.startX = this.x;
    this.startY = this.y;
    this.startZ = this.z;
    this.age = 0;
    this.mesh = null;
  }

  /** where the projectile should be right now */
  positionAt(t) {
    if (!this.arc) {
      return {
        x: this.x + (this.tx - this.x) * t,
        y: this.y + (this.ty - this.y) * t,
        z: this.z + (this.tz - this.z) * t,
      };
    }
    // lobbed shell: parabola over the straight line
    const x = this.x + (this.tx - this.x) * t;
    const z = this.z + (this.tz - this.z) * t;
    const span = dist(this.x, this.z, this.tx, this.tz);
    const arcHeight = Math.min(9, 1.4 + span * 0.32);
    const y = this.y + (this.ty - this.y) * t + Math.sin(Math.PI * t) * arcHeight;
    return { x, y, z };
  }
}

export class ProjectileManager {
  /**
   * @param {THREE.Scene} scene
   * @param {object} hooks { onHit(projectile, point), onExplode(projectile, point), enemyLookup(id) }
   */
  constructor(scene, hooks = {}) {
    this.scene = scene;
    this.hooks = hooks;
    this.list = [];
    this.rng = new Rng(99);
    this.group = new THREE.Group();
    this.group.name = 'projectiles';
    scene.add(this.group);
    this._geo = {
      bullet: new THREE.SphereGeometry(0.12, 6, 5),
      shell: new THREE.SphereGeometry(0.22, 8, 6),
      rocket: new THREE.CylinderGeometry(0.1, 0.14, 0.7, 6),
      missile: new THREE.CylinderGeometry(0.12, 0.16, 0.9, 6),
      canister: new THREE.CylinderGeometry(0.18, 0.18, 0.5, 8),
    };
  }

  spawn(opts) {
    if (this.list.length >= MAX_PROJECTILES) return null;
    const p = new Projectile(opts);
    const geo = this._geo[p.kind] || this._geo.bullet;
    const mat = new THREE.MeshBasicMaterial({ color: p.color });
    p.mesh = new THREE.Mesh(geo, mat);
    p.mesh.position.set(p.x, p.y, p.z);
    this.group.add(p.mesh);
    this.list.push(p);
    return p;
  }

  /** fire from a tower muzzle toward a target */
  fire(tower, target, damage) {
    const def = tower.def;
    const muzzle = tower.muzzleWorld();
    const kind = def.projectile === 'none' ? 'bullet' : def.projectile;
    const speed = def.projectile === 'sniper' ? 160 : def.projectile === 'bullet' ? 90 : def.projectile === 'beam' ? 240 : 46;

    if (def.projectile === 'beam') {
      // a beam is instantaneous: draw a short-lived line and hit at once
      this.hooks.onHit?.({ tower, target, damage, kind: 'beam', aoe: 0, x: target.x, z: target.z, point: muzzle }, { x: target.x, y: 1, z: target.z });
      return null;
    }

    return this.spawn({
      kind: kind === 'flame' ? 'shell' : kind,
      x: muzzle.x, y: muzzle.y, z: muzzle.z,
      tx: target.x, ty: 1, tz: target.z,
      speed,
      damage,
      aoe: def.aoe || 0,
      targetId: target.id,
      towerId: tower.id,
      arc: !!def.arc || def.projectile === 'mortar',
      color: def.color,
      effect: def.effect || null,
    });
  }

  update(dt, enemyLookup) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.age += dt;
      const target = p.targetId != null ? enemyLookup(p.targetId) : null;
      if (target && !target.dead) {
        p.tx = target.x;
        p.tz = target.z;
        p.ty = 1;
      }
      const total = Math.max(0.02, dist(p.x, p.z, p.tx, p.tz) / p.speed);
      const t = Math.min(1, p.age / total);
      const pos = p.positionAt(t);
      if (p.mesh) {
        p.mesh.position.set(pos.x, pos.y, pos.z);
        if (p.kind === 'rocket' || p.kind === 'missile') {
          p.mesh.lookAt(p.tx, 1, p.tz);
        }
      }
      if (t >= 1 || p.age > p.life) {
        this.impact(p, { x: p.tx, y: p.ty, z: p.tz });
        this.remove(i);
      }
    }
  }

  impact(p, point) {
    if (p.aoe > 0) {
      this.hooks.onExplode?.(p, point);
      bus.emit(EVENTS.EXPLOSION, { x: point.x, y: point.y, z: point.z, radius: p.aoe, color: p.color });
    } else {
      this.hooks.onHit?.(p, point);
    }
    bus.emit(EVENTS.PROJECTILE_HIT, { projectile: p, point });
  }

  remove(index) {
    const p = this.list[index];
    if (p && p.mesh) {
      this.group.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.list.splice(index, 1);
  }

  clear() {
    for (let i = this.list.length - 1; i >= 0; i--) this.remove(i);
  }

  get count() { return this.list.length; }

  dispose() {
    this.clear();
    this.scene.remove(this.group);
    for (const g of Object.values(this._geo)) g.dispose();
  }
}

export default ProjectileManager;
