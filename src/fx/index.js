/**
 * fx/index.js — the juice layer: tracers, muzzle flashes, impacts, dust,
 * death bursts, damage numbers and screen shake.
 *
 * Everything is pooled and additive-blended, and every effect decays on
 * its own timer, so the module can be called from combat code without
 * worrying about cleanup.
 */

import * as THREE from 'three';

const MAX_SPRITES = 240;

function makeGlowTexture() {
  const size = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,226,170,.75)');
  grad.addColorStop(1, 'rgba(255,180,90,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FX {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.group = new THREE.Group();
    this.group.name = 'fx';
    scene.add(this.group);

    this.glowTex = makeGlowTexture();
    this.sprites = [];
    this.tracers = [];
    this.rings = [];
    this.shakeAmount = 0;
    this.shakeTime = 0;
    this._shakeOffset = new THREE.Vector3();

    this._spriteGeo = new THREE.PlaneGeometry(1, 1);
    this._tracerGeo = new THREE.BufferGeometry();
    this._tracerGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this._ringGeo = new THREE.RingGeometry(0.5, 0.62, 24);
  }

  /* ---------------- pool helpers ---------------- */

  _sprite(x, y, z, { color = 0xffd27a, size = 1, life = 0.3, growth = 2.2, opacity = 1 } = {}) {
    if (this.sprites.length >= MAX_SPRITES) return null;
    const mat = new THREE.SpriteMaterial({
      map: this.glowTex, color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    this.group.add(sprite);
    const fx = { sprite, life, maxLife: life, growth, startSize: size };
    this.sprites.push(fx);
    return fx;
  }

  /* ---------------- effects ---------------- */

  muzzleFlash(pos, color = 0xffd27a) {
    this._sprite(pos.x, pos.y, pos.z, { color, size: 2.2, life: 0.11, growth: 1.7 });
    this._sprite(pos.x, pos.y, pos.z, { color: 0xfff2c8, size: 4.0, life: 0.16, growth: 2.8, opacity: 0.55 });
  }

  tracer(from, to, color = 0xffd27a, life = 0.08) {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array([from.x, from.y, from.z, to.x, to.y, to.z]);
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, linewidth: 3 });
    const line = new THREE.Line(geo, mat);
    this.group.add(line);
    this.tracers.push({ line, life, maxLife: life });
  }

  impact(point, color = 0xffc46a, scale = 1) {
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.5 * scale;
      this._sprite(point.x + Math.cos(a) * r, point.y + Math.random() * 0.5, point.z + Math.sin(a) * r, {
        color, size: 1.5 * scale, life: 0.22 + Math.random() * 0.14, growth: 2.6,
      });
    }
  }

  explosion(point, radius = 3, color = 0xff8a3c) {
    this._sprite(point.x, point.y + 0.4, point.z, { color: 0xfff0c0, size: radius * 1.8, life: 0.2, growth: 2.6 });
    this._sprite(point.x, point.y + 0.6, point.z, { color, size: radius * 2.6, life: 0.5, growth: 2.2, opacity: 0.9 });
    this._sprite(point.x, point.y + 1.0, point.z, { color: 0x6b5540, size: radius * 2.2, life: 0.95, growth: 1.8, opacity: 0.55 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this._sprite(point.x + Math.cos(a) * radius * 0.4, point.y + 0.3, point.z + Math.sin(a) * radius * 0.4, {
        color: 0xffb060, size: 2.0, life: 0.34, growth: 2.8,
      });
    }
    const ring = new THREE.Mesh(this._ringGeo, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(point.x, point.y + 0.06, point.z);
    ring.scale.setScalar(radius * 0.5);
    this.group.add(ring);
    this.rings.push({ mesh: ring, life: 0.5, maxLife: 0.5, radius });
    this.shake(0.35, 0.35);
  }

  deathBurst(point, color = 0xd9a878) {
    for (let i = 0; i < 5; i++) {
      this._sprite(point.x + (Math.random() - 0.5) * 0.6, point.y + 0.4, point.z + (Math.random() - 0.5) * 0.6, {
        color, size: 1.6, life: 0.55, growth: 2.0, opacity: 0.75,
      });
    }
  }

  dust(point, color = 0xcbb08a) {
    this._sprite(point.x, point.y + 0.15, point.z, { color, size: 2.0, life: 1.1, growth: 2.6, opacity: 0.4 });
  }

  /** ambient dust drifting across the battlefield */
  ambientDust(count = 60) {
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 120;
      const z = (Math.random() - 0.5) * 110;
      const fx = this._sprite(x, 1 + Math.random() * 6, z, {
        color: 0xe8cfa8, size: 1.2 + Math.random() * 1.6, life: 6 + Math.random() * 6, growth: 1.05, opacity: 0.12,
      });
      if (fx) {
        fx.drift = { x: 0.35 + Math.random() * 0.4, y: 0.05, z: 0.12 };
        fx.sprite.material.opacity = 0.10;
        fx.loop = true;
      }
    }
  }

  shake(amount = 0.3, time = 0.3) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
    this.shakeTime = Math.max(this.shakeTime, time);
  }

  /* ---------------- frame ---------------- */

  update(dt) {
    // sprites
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const fx = this.sprites[i];
      fx.life -= dt;
      const t = 1 - fx.life / fx.maxLife;
      const s = fx.startSize * (1 + (fx.growth - 1) * t);
      fx.sprite.scale.setScalar(s);
      if (fx.drift) {
        fx.sprite.position.x += fx.drift.x * dt;
        fx.sprite.position.y += fx.drift.y * dt;
        fx.sprite.position.z += fx.drift.z * dt;
      }
      fx.sprite.material.opacity = Math.max(0, (1 - t) * (fx.loop ? 0.10 : 1));
      if (fx.life <= 0) {
        this.group.remove(fx.sprite);
        fx.sprite.material.dispose();
        this.sprites.splice(i, 1);
      }
    }
    // tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      tr.line.material.opacity = Math.max(0, tr.life / tr.maxLife);
      if (tr.life <= 0) {
        this.group.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        this.tracers.splice(i, 1);
      }
    }
    // shock rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(r.radius * (0.5 + t * 1.6));
      r.mesh.material.opacity = Math.max(0, 0.7 * (1 - t));
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
      }
    }
    // camera shake
    if (this.shakeTime > 0 && this.camera) {
      this.shakeTime -= dt;
      this.shakeAmount *= Math.exp(-6 * dt);
      const a = this.shakeAmount;
      this._shakeOffset.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, 0);
      this.camera.position.add(this._shakeOffset);
    }
  }

  get activeCount() { return this.sprites.length + this.tracers.length + this.rings.length; }

  dispose() {
    for (const fx of this.sprites) { this.group.remove(fx.sprite); fx.sprite.material.dispose(); }
    for (const tr of this.tracers) { this.group.remove(tr.line); tr.line.geometry.dispose(); tr.line.material.dispose(); }
    for (const r of this.rings) { this.group.remove(r.mesh); r.mesh.material.dispose(); }
    this.sprites.length = 0; this.tracers.length = 0; this.rings.length = 0;
    this.scene.remove(this.group);
    this.glowTex.dispose();
    this._spriteGeo.dispose();
    this._ringGeo.dispose();
  }
}

export default FX;
