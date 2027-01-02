/**
 * enemies/manager.js — spawns, updates and draws every raider.
 *
 * Bodies are simple primitives with a per-type colour and a health bar
 * sprite, which is enough to read a unit at play zoom and costs almost
 * nothing. Dead units fade and drop a small sand burst.
 */

import * as THREE from 'three';
import { ENEMIES, WORLD } from '../core/config.js';
import { Enemy } from './unit.js';
import { Rng } from '../core/math.js';
import { StatusFx } from './statusfx.js';
import { buildEnemyModel } from './models.js';

/** a nameplate texture: the boss name on a dark pill, drawn once per boss */
function nameplateTexture(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 128);
  const w = 480, h = 92, x = (512 - w) / 2, y = (128 - h) / 2, r = 26;
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fillStyle = 'rgba(14,9,5,0.86)';
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(226,182,92,0.9)';
  g.stroke();
  g.fillStyle = '#ffe6b0';
  g.font = '700 54px Tajawal, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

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
      bar: new THREE.PlaneGeometry(1, 1),
    };
    this._barBg = new THREE.MeshBasicMaterial({ color: 0x140d05, transparent: true, opacity: 0.85, depthTest: false, toneMapped: false });
    this._barFill = new THREE.MeshBasicMaterial({ color: 0x86ef9a, depthTest: false, toneMapped: false, transparent: true });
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
    const S = def.radius * 4.3;                      // units must read at play zoom
    const mesh = new THREE.Group();
    // own material per unit: status effects tint the body and must not leak
    // across every other unit of the same type
    const bodyMat = this.materialFor(key).clone();
    const model = buildEnemyModel(key, S, bodyMat);
    mesh.add(model.root);
    const body = model.body;
    enemy.body = body;

    if (!def.air && (key === 'raider' || key === 'brute' || key === 'runner')) {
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
    bg.scale.set(S * 1.45, S * 0.3, 1);
    bg.renderOrder = 4;
    const fill = new THREE.Mesh(this._geo.bar, this._barFill.clone());
    fill.scale.set(S * 1.45, S * 0.19, 1);
    fill.position.z = 0.02;
    fill.renderOrder = 6;
    bar.add(bg, fill);
    bar.renderOrder = 5;
    // the bar lives outside the spinning unit mesh so it can face the camera
    // squarely; a child of the mesh inherits its yaw and ends up tilted
    this.group.add(bar);
    enemy.bar = bar;
    enemy.barLift = def.boss ? S * 1.75 : S * 1.3;
    enemy.barFill = fill;

    enemy.statusFx = new StatusFx(S, body, { host: this.group, camera: () => this._camera });

    // a boss carries its name over its head
    if (def.boss) {
      const plate = new THREE.Sprite(new THREE.SpriteMaterial({
        map: nameplateTexture(def.name), transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      }));
      plate.scale.set(9.5, 2.4, 1);
      plate.renderOrder = 11;
      this.group.add(plate);
      enemy.nameplate = plate;
    }
    // a boss glows: a hot ring at its feet and a slow pulse in the armour, so
    // it reads as alive rather than as a red prop
    if (def.boss) {
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xff8a3c, transparent: true, opacity: 0.6, side: THREE.DoubleSide,
        depthWrite: false, toneMapped: false,
      });
      const glow = new THREE.Mesh(new THREE.RingGeometry(S * 0.52, S * 0.74, 32), glowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = -S * 0.9;
      glow.renderOrder = 2;
      mesh.add(glow);
      enemy.glow = glow;
      if (bodyMat.emissive) bodyMat.emissive.setHex(0xff7a3c);
    }
    mesh.add(enemy.statusFx.group);

    mesh.position.set(0, def.air ? 4 : S * 0.9 + WORLD.roadLift, 0);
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
        // ground units stand on the road surface, which is lifted off the terrain
        const base = e.air ? 4 : (e.def.radius * 4.3) * 0.9 + WORLD.roadLift;
        e.mesh.position.set(e.x, base + e.y + bob, e.z);
        e.mesh.rotation.y += dt * (e.air ? 1.4 : 1.8);
        if (e.legs) {
          const swing = Math.sin(e.age * 9) * 0.5;
          e.legs[0].rotation.x = swing;
          e.legs[1].rotation.x = -swing;
        }
        if (e.bar) {
          e.bar.position.set(e.x, base + e.y + bob + e.barLift, e.z);
          if (e.nameplate) e.nameplate.position.set(e.x, base + e.y + bob + e.barLift + 2.1, e.z);
          e.bar.quaternion.copy(this._camera ? this._camera.quaternion : e.bar.quaternion);
          const pct = Math.max(0, e.hp / e.maxHp);
          const barW = e.def.radius * 4.3 * 1.45;
          e.barFill.scale.x = Math.max(0.001, barW * pct);
          e.barFill.position.x = -barW * (1 - pct) / 2;
          e.barFill.material.color.setHSL(0.33 * pct, 0.75, 0.55);
        }
        if (e.glow) {
          const p = 0.5 + 0.5 * Math.sin(e.age * 2.6);
          e.glow.material.opacity = 0.3 + 0.45 * p;
          const sc = 0.96 + 0.12 * p;
          e.glow.scale.set(sc, sc, 1);
          if (e.body && e.body.material && e.body.material.emissiveIntensity !== undefined) {
            e.body.material.emissiveIntensity = 0.25 + 0.55 * p;
          }
        }
        if (e.statusFx) e.statusFx.update(e, dt);
        if (e.dead) e.mesh.scale.multiplyScalar(1 - Math.min(1, dt * 4));
      }
      if (e.dead || e.escaped) {
        if (e.mesh) {
          this.group.remove(e.mesh);
          if (e.bar) this.group.remove(e.bar);
          if (e.nameplate) this.group.remove(e.nameplate);
          if (e.body && e.body.material) e.body.material.dispose();
          if (e.barFill && e.barFill.material) e.barFill.material.dispose();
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
