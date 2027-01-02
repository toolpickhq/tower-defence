/**
 * enemies/statusfx.js — the little markers that say what is happening to a unit.
 *
 * The simulation already tracks burn, slow, blind and poison timers on the
 * Enemy; without a visual the player cannot tell a burning brute from a
 * healthy one at play zoom. Each marker is a cheap unlit primitive that is
 * only visible while its timer is running, so a clean unit costs nothing.
 *
 * Geometry is shared between units; materials are per unit because each one
 * animates its own opacity.
 */

import * as THREE from 'three';

const GEO = {
  flame: new THREE.ConeGeometry(0.18, 0.55, 6),
  ring: new THREE.RingGeometry(0.5, 0.95, 24),
  orb: new THREE.SphereGeometry(0.16, 8, 6),
};

/**
 * Additive markers vanish against bright sand, so these use normal blending
 * with saturated colours: a burning unit has to read from across the map.
 */
function mat(color) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
}

export class StatusFx {
  /** @param {number} scale the unit's body scale, so markers fit the silhouette */
  constructor(scale = 1) {
    const s = Math.max(0.6, scale);
    this.group = new THREE.Group();
    this.group.renderOrder = 6;
    this.group.visible = false;

    // burn: three flames licking up from the body
    this.flames = [];
    for (let i = 0; i < 3; i++) {
      const flame = new THREE.Mesh(GEO.flame, mat(0xff5a1e));
      const a = (i / 3) * Math.PI * 2;
      flame.position.set(Math.cos(a) * 0.5 * s, (0.35 + i * 0.1) * s, Math.sin(a) * 0.5 * s);
      flame.scale.setScalar(s * 0.95);
      this.group.add(flame);
      this.flames.push(flame);
    }

    // slow: a cold ring on the ground under the unit
    this.slowRing = new THREE.Mesh(GEO.ring, mat(0x2aa8ff));
    this.slowRing.rotation.x = -Math.PI / 2;
    this.slowRing.position.y = -0.42 * s;
    this.slowRing.scale.setScalar(s * 1.1);
    this.group.add(this.slowRing);

    // blind: a purple mote circling the head
    this.blindOrb = new THREE.Mesh(GEO.orb, mat(0x9a4dff));
    this.blindOrb.position.y = 1.05 * s;
    this.group.add(this.blindOrb);

    // poison: a sickly green mote that sits on the chest
    this.poisonOrb = new THREE.Mesh(GEO.orb, mat(0x2fc95e));
    this.poisonOrb.position.set(0, 0.1 * s, 0.32 * s);
    this.poisonOrb.scale.setScalar(1.4);
    this.group.add(this.poisonOrb);

    this.scale = s;
  }

  /** show/hide and animate every marker from the enemy's live timers */
  update(enemy, dt) {
    const burn = enemy.burnTimer > 0;
    const slow = enemy.slowTimer > 0 && enemy.slowFactor < 0.999;
    const blind = enemy.blindTimer > 0;
    const poison = enemy.poisonTimer > 0;
    const any = burn || slow || blind || poison;
    this.group.visible = any;
    if (!any) return;

    const t = enemy.age || 0;

    this.flames.forEach((flame, i) => {
      flame.visible = burn;
      if (!burn) return;
      const wobble = 0.85 + Math.sin(t * 11 + i * 2.1) * 0.18;
      flame.scale.set(this.scale * 0.95 * wobble, this.scale * (1.05 + wobble * 0.3), this.scale * 0.95 * wobble);
      flame.material.opacity = 0.55 + Math.sin(t * 13 + i) * 0.3;
      flame.rotation.y += dt * 2.4;
    });

    this.slowRing.visible = slow;
    if (slow) {
      this.slowRing.rotation.z += dt * 1.6;
      this.slowRing.material.opacity = 0.35 + Math.sin(t * 4) * 0.12;
    }

    this.blindOrb.visible = blind;
    if (blind) {
      const a = t * 4.5;
      this.blindOrb.position.set(Math.cos(a) * 0.5 * this.scale, 1.05 * this.scale, Math.sin(a) * 0.5 * this.scale);
      this.blindOrb.material.opacity = 0.55 + Math.sin(t * 6) * 0.25;
    }

    this.poisonOrb.visible = poison;
    if (poison) {
      this.poisonOrb.material.opacity = 0.4 + Math.sin(t * 3) * 0.2;
      this.poisonOrb.position.y = (0.1 + Math.sin(t * 2.2) * 0.08) * this.scale;
    }
  }
}

export default StatusFx;
