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
import { StatusFx } from './statusfx.js';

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
      legs: new THREE.BoxGeometry(0.18, 0.5, 0.18),
      air: new THREE.OctahedronGeometry(0.55, 0),
      bar: new THREE.PlaneGeometry(1, 0.12),
    };
    this._barBg = new THREE.MeshBasicMaterial({ color: 0x1b1208, transparent: true, opacity: 0.75, depthTest: false });
    this._barFill = new THREE.MeshBasicMaterial({ color: 0x7fd68a, depthTest: false });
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
    const S = def.radius * 3.4;                      // units must read at play zoom
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(def.air ? this._geo.air : this._geo.body, this.materialFor(key));
    body.castShadow = true;
    body.scale.setScalar(S);
    mesh.add(body);
    enemy.body = body;

    if (!def.air) {
      const legMat = new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.9 });
      enemy.legs = [];
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(this._geo.legs, legMat);
        leg.position.set(side * S * 0.42, -S * 0.55, 0);
        leg.scale.setScalar(S * 1.6);
        leg.castShadow = true;
        mesh.add(leg);
        enemy.legs.push(leg);
      }
    }

    // health bar: background + fill, always facing the camera
    const bar = new THREE.Group();
    const bg = new THREE.Mesh(this._geo.bar, this._barBg);
    bg.scale.set(S * 2.6, 1, 1);
    const fill = new THREE.Mesh(this._geo.bar, this._barFill.clone());
    fill.scale.set(S * 2.6, 1, 1);
    fill.position.z = 0.01;
    bar.add(bg, fill);
    bar.position.y = S * 1.5;
    bar.renderOrder = 5;
    mesh.add(bar);
    enemy.bar = bar;
    enemy.barFill = fill;

    enemy.statusFx = new StatusFx(S);
    mesh.add(enemy.statusFx.group);

    mesh.position.set(0, def.air ? 4 : S * 0.9, 0);
    enemy.mesh = mesh;
    this.group.add(mesh);
    this.list.push(enemy);
    return enemy;
  }

  lookup(id) {
    return this.list.find((e) => e.id === id) || null;
  }

  setCamera(camera) { this._camera = camera; }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      e.update(dt, this.road);
      if (e.mesh) {
        const bob = e.air ? Math.sin(e.age * 3) * 0.15 : Math.abs(Math.sin(e.age * 9)) * 0.12;
        const base = e.air ? 4 : (e.def.radius * 3.4) * 0.9;
        e.mesh.position.set(e.x, base + e.y + bob, e.z);
        e.mesh.rotation.y += dt * (e.air ? 1.4 : 1.8);
        if (e.legs) {
          const swing = Math.sin(e.age * 9) * 0.5;
          e.legs[0].rotation.x = swing;
          e.legs[1].rotation.x = -swing;
        }
        if (e.bar) {
          e.bar.quaternion.copy(this._camera ? this._camera.quaternion : e.bar.quaternion);
          const pct = Math.max(0, e.hp / e.maxHp);
          e.barFill.scale.x = Math.max(0.001, e.def.radius * 3.4 * 2.6 * pct);
          e.barFill.position.x = -(e.def.radius * 3.4 * 2.6) * (1 - pct) / 2;
          e.barFill.material.color.setHSL(0.33 * pct, 0.75, 0.55);
        }
        if (e.statusFx) e.statusFx.update(e, dt);
        if (e.dead) e.mesh.scale.multiplyScalar(1 - Math.min(1, dt * 4));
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
