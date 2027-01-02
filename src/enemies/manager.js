/**
 * enemies/manager.js — spawns, updates and draws every raider.
 *
 * Bodies are simple primitives with a per-type colour and a health bar
 * sprite, which is enough to read a unit at play zoom and costs almost
 * nothing. Dead units fade and drop a small sand burst.
 */

import * as THREE from 'three';
import { ENEMIES } from '../core/config.js';
import { Enemy } from './unit.js';
import { Rng } from '../core/math.js';

export class EnemyManager {
  constructor(scene, road, { rng = new Rng(7) } = {}) {
    this.scene = scene;
    this.road = road;
    this.rng = rng;
    this.list = [];
    this.group = new THREE.Group();
    this.group.name = 'enemies';
    scene.add(this.group);

    this._geo = {
      body: new THREE.CapsuleGeometry(0.42, 0.7, 4, 8),
      air: new THREE.OctahedronGeometry(0.55, 0),
      bar: new THREE.PlaneGeometry(1, 0.1),
    };
    this._mats = new Map();
  }

  materialFor(key) {
    if (!this._mats.has(key)) {
      const def = ENEMIES[key] || ENEMIES.raider;
      this._mats.set(key, new THREE.MeshStandardMaterial({
        color: new THREE.Color(def.color),
        roughness: 0.65,
        metalness: 0.25,
        emissive: new THREE.Color(def.color).multiplyScalar(0.12),
      }));
    }
    return this._mats.get(key);
  }

  spawn(key, opts = {}) {
    const def = ENEMIES[key];
    if (!def) return null;
    const enemy = new Enemy(def, opts);
    const mesh = new THREE.Mesh(def.air ? this._geo.air : this._geo.body, this.materialFor(key));
    mesh.castShadow = true;
    mesh.scale.setScalar(def.radius * 1.5);
    mesh.position.set(0, def.air ? 4 : 0.9, 0);
    enemy.mesh = mesh;
    this.group.add(mesh);
    this.list.push(enemy);
    return enemy;
  }

  lookup(id) {
    return this.list.find((e) => e.id === id) || null;
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      e.update(dt, this.road);
      if (e.mesh) {
        e.mesh.position.set(e.x, (e.air ? 4 : 0.9) + e.y, e.z);
        e.mesh.rotation.y += dt * (e.air ? 1.4 : 3);
        if (e.dead) {
          e.mesh.scale.multiplyScalar(1 - Math.min(1, dt * 4));
        }
      }
      if (e.dead || e.escaped) {
        if (e.mesh) {
          this.group.remove(e.mesh);
        }
        this.list.splice(i, 1);
      }
    }
  }

  get alive() { return this.list.filter((e) => e.alive); }
  get count() { return this.list.length; }

  clear() {
    for (const e of this.list) {
      if (e.mesh) this.group.remove(e.mesh);
    }
    this.list.length = 0;
  }

  dispose() {
    this.clear();
    this.scene.remove(this.group);
    for (const g of Object.values(this._geo)) g.dispose();
    for (const m of this._mats.values()) m.dispose();
  }
}

export default EnemyManager;
