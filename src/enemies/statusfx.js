/**
 * enemies/statusfx.js — status markers that read at play zoom.
 *
 * The simulation tracks burn, slow, blind and poison on every Enemy. This
 * module turns those timers into something a player can name in one glance on
 * an 844x390 frame, where a raider's body is only ~35px tall.
 *
 * Each status gets two layers, because at this size colour is read before
 * shape is:
 *
 *   1. a wide ring flat on the road under the feet, in the status colour
 *   2. a shape anchored to the body itself
 *        burn   flames climbing the whole body, a plume above the head, embers
 *        slow   an ice cage around the body and two counter-turning rings
 *        blind  a halo turning over the head with three motes
 *        poison bubbles rising through the body
 *
 * The unit's own material is tinted as well, so a burning raider cannot be
 * mistaken for a healthy one even at a glance. A clean unit costs nothing: the
 * whole group is hidden and the material is restored.
 *
 * Geometry is shared across units. Materials are per unit, since each unit
 * animates its own opacity.
 */

import * as THREE from 'three';

const GEO = {
  flame: new THREE.ConeGeometry(0.48, 1.45, 7),
  plume: new THREE.ConeGeometry(0.72, 2.1, 9),
  plumeCore: new THREE.ConeGeometry(0.4, 1.6, 9),
  ringWide: new THREE.RingGeometry(0.95, 1.38, 40),
  ringThin: new THREE.RingGeometry(1.5, 1.66, 40),
  ice: new THREE.IcosahedronGeometry(0.92, 1),
  halo: new THREE.TorusGeometry(0.95, 0.18, 8, 26),
  orb: new THREE.SphereGeometry(0.2, 8, 6),
  bubble: new THREE.SphereGeometry(0.36, 8, 6),
};

const COLOR = {
  burn: 0xff2a00,
  burnCore: 0xffd93a,
  slow: 0x22c4ff,
  blind: 0xc23bff,
  poison: 0x2bff77,
};

/** saturated, normal-blended material: additive vanishes against bright sand */
function mat(color, opacity = 0.95, extra = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...extra,
  });
}


/* ------------------------------------------------------------------ *
 * status icons
 *
 * At 844x390 a unit is ~40px tall, so a 3D marker on the body is read as
 * colour more than shape. A small badge above the health bar says exactly
 * which effect is running: flame, snowflake, crossed eye, droplet. The glyphs
 * are drawn here on a canvas so the game needs no image assets.
 * ------------------------------------------------------------------ */

const ICON_PX = 64;

function iconCanvas(draw, ring) {
  const c = document.createElement('canvas');
  c.width = c.height = ICON_PX;
  const g = c.getContext('2d');
  g.clearRect(0, 0, ICON_PX, ICON_PX);
  // dark disc so the badge reads over bright sand and over the body
  g.beginPath();
  g.arc(32, 32, 30, 0, Math.PI * 2);
  g.fillStyle = 'rgba(12,9,6,0.88)';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = ring;
  g.stroke();
  draw(g);
  return c;
}

const ICONS = {
  burn: () => iconCanvas((g) => {
    // a flame: a teardrop leaning right with a hot core
    g.beginPath();
    g.moveTo(32, 12);
    g.bezierCurveTo(46, 26, 48, 38, 40, 47);
    g.bezierCurveTo(34, 54, 22, 52, 19, 44);
    g.bezierCurveTo(15, 34, 24, 26, 32, 12);
    g.closePath();
    g.fillStyle = '#ff6a12';
    g.fill();
    g.beginPath();
    g.moveTo(32, 30);
    g.bezierCurveTo(39, 38, 39, 45, 32, 47);
    g.bezierCurveTo(26, 47, 24, 40, 32, 30);
    g.closePath();
    g.fillStyle = '#ffe14d';
    g.fill();
  }, '#ff6a12'),

  slow: () => iconCanvas((g) => {
    // a snowflake: six spokes with barbs
    g.strokeStyle = '#7fe4ff';
    g.lineWidth = 6;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = 32 + Math.cos(a) * 18;
      const y = 32 + Math.sin(a) * 18;
      g.beginPath();
      g.moveTo(32, 32);
      g.lineTo(x, y);
      g.stroke();
      g.beginPath();
      g.moveTo(32 + Math.cos(a) * 9, 32 + Math.sin(a) * 9);
      g.lineTo(32 + Math.cos(a + 0.55) * 17, 32 + Math.sin(a + 0.55) * 17);
      g.stroke();
    }
  }, '#7fe4ff'),

  blind: () => iconCanvas((g) => {
    // an eye with a bar through it
    g.strokeStyle = '#d59bff';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(32, 32, 17, 11, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(32, 32, 5, 0, Math.PI * 2);
    g.fillStyle = '#d59bff';
    g.fill();
    g.strokeStyle = '#ff5d5d';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(18, 46);
    g.lineTo(46, 18);
    g.stroke();
  }, '#c23bff'),

  poison: () => iconCanvas((g) => {
    // a droplet with two bubbles
    g.beginPath();
    g.moveTo(32, 13);
    g.bezierCurveTo(44, 28, 45, 38, 37, 45);
    g.bezierCurveTo(29, 51, 20, 46, 20, 37);
    g.bezierCurveTo(20, 29, 26, 22, 32, 13);
    g.closePath();
    g.fillStyle = '#39e06a';
    g.fill();
    g.fillStyle = '#c8ffd8';
    g.beginPath();
    g.arc(44, 44, 4, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(50, 32, 2.5, 0, Math.PI * 2);
    g.fill();
  }, '#39e06a'),
};

const ICON_TEXTURES = {};

function iconTexture(kind) {
  if (!ICON_TEXTURES[kind]) {
    ICON_TEXTURES[kind] = new THREE.CanvasTexture(ICONS[kind]());
    ICON_TEXTURES[kind].colorSpace = THREE.SRGBColorSpace;
  }
  return ICON_TEXTURES[kind];
}

export class StatusFx {
  /**
   * @param {number} scale the unit's body scale (radius * k), so every marker
   *   is sized in body widths and fits any enemy type
   * @param {THREE.Mesh} [body] the unit mesh whose material gets tinted
   */
  constructor(scale = 1, body = null, opts = {}) {
    const s = Math.max(0.6, scale);
    this.scale = s;
    this.body = body;
    // badges live outside the spinning unit mesh, so a row of them stays
    // level on screen instead of swinging round with the body's yaw
    this.host = opts.host || null;
    this.camera = opts.camera || null;
    this._right = new THREE.Vector3();

    if (body && body.material) {
      // remember the untouched look so a clean unit goes back to it exactly
      this.baseEmissive = body.material.emissive ? body.material.emissive.clone() : null;
      this.baseEmissiveIntensity = body.material.emissiveIntensity ?? 1;
    }

    this.group = new THREE.Group();
    this.group.renderOrder = 6;
    this.group.visible = false;

    /* the ground ring every status shares, one per colour */
    this.rings = {
      burn: this._groundRing(COLOR.burn, 0.85),
      slow: this._groundRing(COLOR.slow, 0.9),
      blind: this._groundRing(COLOR.blind, 0.85),
      poison: this._groundRing(COLOR.poison, 0.85),
    };

    /* ---- burn: flames that climb the body, from the feet to above the head */
    this.burn = new THREE.Group();
    this.flames = [];
    for (let i = 0; i < 5; i++) {
      const flame = new THREE.Mesh(GEO.flame, mat(i % 2 ? COLOR.burn : COLOR.burnCore, 0.92));
      const a = (i / 5) * Math.PI * 2;
      flame.position.set(Math.cos(a) * 0.44 * s, -0.1 * s, Math.sin(a) * 0.44 * s);
      flame.scale.setScalar(s);
      this.burn.add(flame);
      this.flames.push(flame);
    }
    // a second ring of flames higher up, so the fire climbs the body instead
    // of standing beside it as one cone
    this.tongues = [];
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(GEO.flame, mat(i % 2 ? COLOR.burnCore : COLOR.burn, 0.9));
      const a = (i / 4) * Math.PI * 2 + 0.7;
      f.position.set(Math.cos(a) * 0.3 * s, 0.7 * s, Math.sin(a) * 0.3 * s);
      f.scale.setScalar(s * 0.85);
      this.burn.add(f);
      this.tongues.push(f);
    }
    this.plumeCore = new THREE.Mesh(GEO.plumeCore, mat(COLOR.burnCore, 0.95));
    this.plumeCore.position.y = 1.15 * s;
    this.plumeCore.scale.setScalar(s * 0.9);
    this.burn.add(this.plumeCore);
    this.embers = [];
    for (let i = 0; i < 5; i++) {
      const ember = new THREE.Mesh(GEO.orb, mat(0xffd066, 0.9));
      ember.scale.setScalar(s * 0.5);
      this.burn.add(ember);
      this.embers.push(ember);
    }
    this.group.add(this.burn);

    /* ---- slow: an ice cage around the body, rings turning under the feet */
    this.slow = new THREE.Group();
    this.iceCage = new THREE.Mesh(GEO.ice, new THREE.MeshBasicMaterial({
      color: 0x7fdcff, wireframe: true, transparent: true, opacity: 0.26, depthWrite: false,
    }));
    this.iceCage.position.y = 0.2 * s;
    this.iceCage.scale.set(s * 0.92, s * 1.05, s * 0.92);
    this.slowOuter = new THREE.Mesh(GEO.ringThin, mat(0xd8f4ff, 0.7));
    this.slowOuter.rotation.x = -Math.PI / 2;
    this.slowOuter.position.y = -0.7 * s;
    this.slowOuter.scale.setScalar(s);
    this.slow.add(this.iceCage, this.slowOuter);
    this.group.add(this.slow);

    /* ---- blind: a halo turning over the head, plus motes around it */
    this.blind = new THREE.Group();
    this.halo = new THREE.Mesh(GEO.halo, mat(COLOR.blind, 0.95));
    this.halo.rotation.x = Math.PI / 2;
    this.halo.position.y = 1.45 * s;
    this.blind.add(this.halo);
    this.motes = [];
    for (let i = 0; i < 3; i++) {
      const mote = new THREE.Mesh(GEO.orb, mat(0xe6c4ff, 0.95));
      mote.scale.setScalar(s * 0.8);
      this.blind.add(mote);
      this.motes.push(mote);
    }
    this.group.add(this.blind);

    /* ---- poison: bubbles climbing through the body */
    this.poison = new THREE.Group();
    this.bubbles = [];
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(GEO.bubble, mat(COLOR.poison, 0.85));
      b.scale.setScalar(s * (0.7 + (i % 3) * 0.2));
      this.poison.add(b);
      this.bubbles.push(b);
    }
    this.group.add(this.poison);

    /* ---- badges: one small icon above the health bar per running effect */
    this.badges = {};
    for (const kind of ['burn', 'slow', 'blind', 'poison']) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: iconTexture(kind),
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }));
      // fixed world size: a badge is UI, it should not grow with a brute
      sprite.scale.set(2.4, 2.4, 1);
      sprite.renderOrder = 12;
      sprite.visible = false;
      (this.host || this.group).add(sprite);
      this.badges[kind] = sprite;
    }
    this._badgeClock = 0;
  }

  /** a flat ring lying on the road under the unit's feet */
  _groundRing(color, opacity) {
    const ring = new THREE.Mesh(GEO.ringWide, mat(color, opacity));
    ring.rotation.x = -Math.PI / 2;
    // a touch above the feet so the road mesh never swallows it
    ring.position.y = -0.72 * this.scale;
    ring.scale.setScalar(this.scale);
    ring.renderOrder = 4;
    this.group.add(ring);
    return ring;
  }

  /**
   * Tint the unit's own material just enough to catch the eye. A heavy tint
   * swallows the body and the unit reads as a coloured splat instead of a
   * raider with a condition, so the body keeps most of its own colour and the
   * badge plus the marker carry the state.
   */
  _tint(color, strength) {
    const m = this.body && this.body.material;
    if (!m || !m.emissive || !this.baseEmissive) return;
    m.emissive.copy(this.baseEmissive).lerp(new THREE.Color(color), 0.3);
    m.emissiveIntensity = this.baseEmissiveIntensity * (1 + strength * 0.45);
  }

  _untint() {
    const m = this.body && this.body.material;
    if (!m || !m.emissive || !this.baseEmissive) return;
    m.emissive.copy(this.baseEmissive);
    m.emissiveIntensity = this.baseEmissiveIntensity;
  }

  /** show/hide and animate every marker from the enemy's live timers */
  update(enemy, dt) {
    const burn = enemy.burnTimer > 0;
    const slow = enemy.slowTimer > 0 && enemy.slowFactor < 0.999;
    const blind = enemy.blindTimer > 0;
    const poison = enemy.poisonTimer > 0;
    const any = burn || slow || blind || poison;

    this.group.visible = any;
    this.rings.burn.visible = burn;
    this.rings.slow.visible = slow;
    this.rings.blind.visible = blind;
    this.rings.poison.visible = poison;

    if (!any) {
      this._untint();
      return;
    }

    const s = this.scale;
    const t = enemy.age || 0;
    const pulse = 0.5 + Math.sin(t * 5) * 0.5;

    this.rings.burn.material.opacity = burn ? 0.55 + pulse * 0.35 : 0;
    this.rings.slow.material.opacity = slow ? 0.6 + pulse * 0.3 : 0;
    this.rings.blind.material.opacity = blind ? 0.55 + pulse * 0.35 : 0;
    this.rings.poison.material.opacity = poison ? 0.55 + pulse * 0.3 : 0;

    this.burn.visible = burn;
    this.slow.visible = slow;
    this.blind.visible = blind;
    this.poison.visible = poison;

    if (burn) {
      this.flames.forEach((f, i) => {
        const wob = 0.9 + Math.sin(t * 12 + i * 1.9) * 0.22;
        f.scale.set(s * wob, s * (1.15 + wob * 0.4), s * wob);
        f.position.y = (-0.3 + Math.sin(t * 7 + i * 2.2) * 0.16) * s;
        f.material.opacity = 0.7 + Math.sin(t * 15 + i) * 0.25;
        f.rotation.y += dt * 3;
      });
      this.tongues.forEach((f, i) => {
        const wob = 0.85 + Math.sin(t * 10 + i * 1.5) * 0.2;
        f.scale.set(s * 0.85 * wob, s * (0.95 + wob * 0.4), s * 0.85 * wob);
        f.position.y = (0.65 + Math.sin(t * 6 + i * 1.7) * 0.14) * s;
        f.material.opacity = 0.75 + Math.sin(t * 12 + i * 2) * 0.2;
      });
      const pw = 0.9 + Math.sin(t * 9) * 0.2;
      this.plumeCore.scale.set(s * 0.75 * pw, s * (1.0 + pw * 0.35), s * 0.75 * pw);
      this.plumeCore.position.y = (1.05 + Math.sin(t * 5 + 1) * 0.12) * s;
      this.embers.forEach((e, i) => {
        const cycle = ((t * 0.9 + i * 0.37) % 1);
        const a = i * 2.1 + t * 1.6;
        e.position.set(Math.cos(a) * 0.5 * s, (-0.5 + cycle * 2.4) * s, Math.sin(a) * 0.5 * s);
        e.material.opacity = 0.9 * (1 - cycle);
      });
    }

    if (slow) {
      this.rings.slow.rotation.z += dt * 0.9;
      this.slowOuter.rotation.z -= dt * 1.7;
      this.iceCage.rotation.y += dt * 0.9;
      this.iceCage.rotation.x = Math.sin(t * 0.7) * 0.15;
      this.iceCage.material.opacity = 0.32 + Math.sin(t * 3) * 0.12;
    }

    if (blind) {
      this.rings.blind.rotation.z -= dt * 1.4;
      this.halo.rotation.z += dt * 2.6;
      this.halo.material.opacity = 0.7 + Math.sin(t * 6) * 0.25;
      this.motes.forEach((m, i) => {
        const a = t * 3.2 + (i / 3) * Math.PI * 2;
        m.position.set(Math.cos(a) * 0.8 * s, (1.4 + Math.sin(t * 4 + i) * 0.1) * s, Math.sin(a) * 0.8 * s);
      });
    }

    if (poison) {
      this.rings.poison.rotation.z += dt * 0.6;
      this.bubbles.forEach((b, i) => {
        const cycle = ((t * 0.7 + i * 0.21) % 1);
        const a = i * 1.7 + t * 2;
        b.position.set(Math.cos(a) * 0.4 * s, (-0.7 + cycle * 1.9) * s, Math.sin(a) * 0.4 * s);
        b.material.opacity = 0.85 * (1 - Math.abs(cycle - 0.5) * 1.2);
      });
    }

    // badges: laid out in a row above the bar, in a fixed order so the eye
    // finds the same slot every time
    const active = [];
    if (burn) active.push('burn');
    if (slow) active.push('slow');
    if (blind) active.push('blind');
    if (poison) active.push('poison');
    const step = 2.7;
    const startX = -((active.length - 1) * step) / 2;
    const cam = this.camera ? this.camera() : null;
    if (cam) this._right.setFromMatrixColumn(cam.matrixWorld, 0);
    const base = enemy.mesh ? enemy.mesh.position : { x: 0, y: 0, z: 0 };
    active.forEach((kind, i) => {
      const b = this.badges[kind];
      const off = startX + i * step;
      b.visible = true;
      b.position.set(
        base.x + (cam ? this._right.x * off : off),
        base.y + s * 1.85,
        base.z + (cam ? this._right.z * off : 0),
      );
    });
    for (const kind of ['burn', 'slow', 'blind', 'poison']) {
      if (!active.includes(kind)) this.badges[kind].visible = false;
    }

    // strongest effect wins the body tint; burn and blind are the loudest
    if (burn) this._tint(COLOR.burn, 1.0);
    else if (blind) this._tint(COLOR.blind, 0.7);
    else if (slow) this._tint(COLOR.slow, 0.6);
    else this._tint(COLOR.poison, 0.6);
  }
}

export default StatusFx;
