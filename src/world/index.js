/**
 * world/index.js — builds the whole battlefield from its parts.
 */

import * as THREE from 'three';
import { WORLD } from '../core/config.js';
import { Terrain } from './terrain.js';
import { Road } from './road.js';
import { Sky } from './sky.js';
import { Lighting } from './lighting.js';
import { Decor } from './decor.js';

export { Terrain, Road, Sky, Lighting, Decor };

export class World {
  constructor(scene, { seed = 1337, density = 1 } = {}) {
    this.scene = scene;
    this.seed = seed;
    this.density = density;

    this.terrain = new Terrain();
    this.road = new Road(this.terrain);
    this.sky = new Sky();
    this.lighting = new Lighting();
    this.decor = new Decor(this.terrain, this.road, { seed, density });

    this.root = new THREE.Group();
    this.root.name = 'world';
  }

  build() {
    this.scene.add(this.root);
    this.root.add(this.sky.build());
    this.root.add(this.lighting.build());
    this.root.add(this.terrain.build());
    this.root.add(this.terrain.buildWater());
    this.root.add(this.road.build());
    this.root.add(this.decor.build());

    const haze = this.sky.hazeColor();
    if (this.scene.fog) this.scene.fog.color.copy(haze);
    this.scene.background = haze.clone();
    return this;
  }

  heightAt(x, z) { return this.terrain.height(x, z); }
  roadPoint(t) { return this.road.pointAt(t); }

  update(camera) {
    this.sky.follow(camera);
    const t = camera.position;
    this.lighting.follow(t.x, t.z);
  }

  dispose() {
    this.terrain.dispose();
    this.road.dispose();
    this.sky.dispose();
    this.lighting.dispose();
    this.decor.dispose();
  }
}
