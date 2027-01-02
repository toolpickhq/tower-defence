/**
 * world/decor.js — rocks, dry scrub and the monuments that make the place
 * feel inhabited. All scattered deterministically from a seed so a replay
 * shows the same battlefield.
 */

import * as THREE from 'three';
import { Rng } from '../core/math.js';

export class Decor {
  constructor(terrain, road, { seed = 1337, rocks = 34, density = 1 } = {}) {
    this.terrain = terrain;
    this.road = road;
    this.seed = seed;
    this.rocks = Math.round(rocks * density);
    this.density = density;
    this.group = null;
  }

  build() {
    const group = new THREE.Group();
    group.name = 'decor';
    const rng = new Rng(this.seed);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a7658, roughness: 0.95, metalness: 0.05, flatShading: true });
    const rockGeo = new THREE.IcosahedronGeometry(1, 0);

    let placed = 0;
    let guard = 0;
    while (placed < this.rocks && guard < this.rocks * 40) {
      guard++;
      const x = rng.range(-120, 120);
      const z = rng.range(-110, 110);
      if (this.terrain.distanceToRoad(x, z) < 7) continue;
      if (this.terrain.slope(x, z) > 1.1) continue;
      const s = rng.range(0.7, 2.6);
      const m = new THREE.Mesh(rockGeo, rockMat);
      m.position.set(x, this.terrain.height(x, z) + s * 0.45, z);
      m.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
      m.scale.set(s, s * rng.range(0.6, 1.05), s);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      placed++;
    }

    // the monument the player defends, at the end of the road
    const end = this.road.pointAt(1);
    const monument = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0xbfae8e, roughness: 0.8, metalness: 0.72 });
    const p1 = new THREE.Mesh(new THREE.ConeGeometry(6.5, 9, 4), stone);
    p1.position.y = 4.5;
    p1.rotation.y = Math.PI / 4;
    const p2 = new THREE.Mesh(new THREE.ConeGeometry(3.6, 5.2, 4), stone);
    p2.position.set(6.2, 2.6, 1.6);
    p2.rotation.y = Math.PI / 4;
    const gate = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.2, 2.2), stone);
    gate.position.set(-4.5, 2.1, 2.4);
    for (const m of [p1, p2, gate]) {
      m.castShadow = true;
      m.receiveShadow = true;
      monument.add(m);
    }
    monument.position.set(end.x + 2, this.terrain.height(end.x + 2, end.z + 3), end.z + 3);
    monument.name = 'monument';
    group.add(monument);

    this.group = group;
    return group;
  }

  dispose() {
    if (!this.group) return;
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    this.group = null;
  }
}

export default Decor;
