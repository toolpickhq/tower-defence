/**
 * world/terrain.js — the ground itself.
 *
 * A height field over the play area: broad dunes, a carved river channel,
 * a flattened shelf where the village stands, and a corridor flattened
 * along the road so the road mesh never sinks into a dune.
 */

import * as THREE from 'three';
import { WORLD, ROAD_POINTS } from '../core/config.js';
import { clamp01, lerp, fbm, ridge, distToPolyline } from '../core/math.js';

export class Terrain {
  constructor({ roadPoints = ROAD_POINTS, world = WORLD } = {}) {
    this.roadPoints = roadPoints;
    this.world = world;
    this.mesh = null;
    this.geometry = null;
    this.material = null;
    this._roadCache = new Map();
  }

  /** raw height before the road corridor is considered */
  baseHeight(x, z) {
    let h = 0;
    h += Math.sin(x * 0.055) * 3.4 + Math.cos(z * 0.048) * 2.8;
    h += Math.sin(x * 0.13 + z * 0.09) * 1.5;
    h += fbm(x * 0.02, z * 0.02, 4) * 6.2;
    h += fbm(x * 0.07, z * 0.07, 3) * 2.1;
    h += ridge(x * 0.03, z * 0.03, 3) * 1.6;

    // river channel carved across the map
    const riverZ = this.world.riverZ + Math.sin(x * 0.07) * 5;
    const dRiver = Math.abs(z - riverZ);
    if (dRiver < 11) h -= (1 - dRiver / 11) * this.world.riverDepth;

    // the village shelf: a gentler plateau in the middle of the map
    const shelf = Math.exp(-((x * x) / 1500 + (z * z) / 900));
    h = h * (1 - shelf * 0.55) - shelf * 0.15;

    return h;
  }

  distanceToRoad(x, z) {
    return distToPolyline(x, z, this.roadPoints);
  }

  /** final height used by everything that sits on the ground */
  height(x, z) {
    let h = this.baseHeight(x, z);
    const d = this.distanceToRoad(x, z);
    const corridor = this.world.roadCorridor;
    if (d < corridor) {
      const t = clamp01(d / corridor);
      h *= 0.30 + 0.70 * t;
    }
    return h;
  }

  /** slope magnitude, used to keep decor off cliffs and towers on flat ground */
  slope(x, z, sample = 0.6) {
    const hx = this.height(x + sample, z) - this.height(x - sample, z);
    const hz = this.height(x, z + sample) - this.height(x, z - sample);
    return Math.hypot(hx, hz) / (sample * 2);
  }

  build() {
    const size = this.world.groundSize;
    const seg = this.world.groundSegments;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color(0xc9a878);
    const cDark = new THREE.Color(0x8f7248);
    const cBank = new THREE.Color(0x7f6a44);
    const cWet = new THREE.Color(0x6d6a4a);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, this.height(x, z));

      const riverZ = this.world.riverZ + Math.sin(x * 0.07) * 5;
      const dRiver = Math.abs(z - riverZ);
      tmp.copy(cSand).lerp(cDark, clamp01((fbm(x * 0.03, z * 0.03, 3) - 0.35) * 1.8));
      if (dRiver < 13) tmp.lerp(cBank, 1 - dRiver / 13);
      if (dRiver < 8) tmp.lerp(cWet, 1 - dRiver / 8);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    this.geometry = geo;
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0.02 });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'terrain';
    return this.mesh;
  }

  /** water surface for the canal */
  buildWater() {
    const geo = new THREE.PlaneGeometry(this.world.groundSize, 24, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x2f6f7d, roughness: 0.16, metalness: 0.5, transparent: true, opacity: 0.92,
    });
    const water = new THREE.Mesh(geo, mat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -2.6, this.world.riverZ);
    water.name = 'water';
    return water;
  }

  dispose() {
    if (this.geometry) this.geometry.dispose();
    if (this.material) this.material.dispose();
    this.mesh = null;
  }
}

export default Terrain;
