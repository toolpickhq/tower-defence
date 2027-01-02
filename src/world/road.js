/**
 * world/road.js — the road the raiders walk, as real geometry.
 *
 * A centripetal Catmull-Rom spline through the road points, sampled into a
 * ribbon that follows the terrain height, with a raised lip on both edges
 * so it reads as cut into the ground rather than painted on it.
 */

import * as THREE from 'three';
import { WORLD, ROAD_POINTS } from '../core/config.js';

export class Road {
  constructor(terrain, { points = ROAD_POINTS, world = WORLD } = {}) {
    this.terrain = terrain;
    this.world = world;
    this.curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    this.curve.curveType = 'centripetal';
    this.curve.tension = 0.5;
    this.mesh = null;
    this.lip = null;
    this.length = this.curve.getLength();
    this._samples = null;
  }

  /** sample the centreline at t in 0..1 */
  pointAt(t) {
    const p = this.curve.getPoint(Math.min(1, Math.max(0, t)));
    return { x: p.x, z: p.z, y: this.terrain.height(p.x, p.z) };
  }

  tangentAt(t) {
    const tan = this.curve.getTangent(Math.min(1, Math.max(0, t)));
    return { x: tan.x, z: tan.z };
  }

  /** evenly spaced samples with position, tangent and normal */
  samples(count = this.world.roadSamples) {
    if (this._samples && this._samples.length === count) return this._samples;
    const out = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const p = this.curve.getPoint(t);
      const tan = this.curve.getTangent(t);
      out.push({
        t,
        x: p.x,
        z: p.z,
        y: this.terrain.height(p.x, p.z),
        tx: tan.x,
        tz: tan.z,
        nx: -tan.z,
        nz: tan.x,
      });
    }
    this._samples = out;
    return out;
  }

  build() {
    const group = new THREE.Group();
    group.name = 'road';

    const samples = this.samples();
    const width = this.world.roadWidth;
    const lift = this.world.roadLift;

    const verts = [];
    const cols = [];
    const idx = [];
    const cDirt = new THREE.Color(0x6f5334);
    const cEdge = new THREE.Color(0x4a3620);

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      for (const side of [-1, 1]) {
        const x = s.x + s.nx * width * side;
        const z = s.z + s.nz * width * side;
        verts.push(x, this.terrain.height(x, z) + lift, z);
        const c = side === -1 ? cEdge : cDirt;
        cols.push(c.r, c.g, c.b);
      }
      if (i < samples.length - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.99, metalness: 0, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    group.add(this.mesh);

    // hard lip on both edges
    const lipMat = new THREE.MeshStandardMaterial({ color: 0x3a2a18, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const lv = [];
      const li = [];
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const x1 = s.x + s.nx * width * side;
        const z1 = s.z + s.nz * width * side;
        const x2 = s.x + s.nx * (width + 0.45) * side;
        const z2 = s.z + s.nz * (width + 0.45) * side;
        lv.push(x1, this.terrain.height(x1, z1) + lift + 0.03, z1);
        lv.push(x2, this.terrain.height(x2, z2) + 0.05, z2);
        if (i < samples.length - 1) {
          const a = i * 2;
          li.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lv, 3));
      lg.setIndex(li);
      lg.computeVertexNormals();
      const lip = new THREE.Mesh(lg, lipMat);
      lip.receiveShadow = true;
      group.add(lip);
      if (side === -1) this.lip = lip;
    }

    return group;
  }

  /** position at a normalised distance along the road, for spawn and leaks */
  positionAtDistance(distance) {
    const t = Math.min(1, Math.max(0, distance / this.length));
    return this.pointAt(t);
  }

  /** nearest road parameter for a world point — used by the smoke and mines */
  nearestT(x, z, steps = 120) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = this.curve.getPoint(t);
      const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
      if (d < bestD) { bestD = d; best = t; }
    }
    return { t: best, distance: Math.sqrt(bestD) };
  }

  dispose() {
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
    }
    this.mesh = null;
  }
}

export default Road;
