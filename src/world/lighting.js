/**
 * world/lighting.js — one warm sun with a real shadow map, a hemisphere
 * fill and a low bounce so the sand keeps its colour in shadow.
 */

import * as THREE from 'three';
import { RENDER } from '../core/config.js';

export class Lighting {
  constructor({ shadowMapSize = RENDER.shadowMapSize, shadows = true, extent = 58 } = {}) {
    this.shadows = shadows;
    this.extent = extent;
    this.sun = null;
    this.hemi = null;
    this.bounce = null;
    this.shadowMapSize = shadowMapSize;
  }

  build() {
    const group = new THREE.Group();
    group.name = 'lighting';

    const sun = new THREE.DirectionalLight(0xffe0b0, 3.1);
    sun.position.set(-38, 46, 26);
    sun.castShadow = this.shadows;
    sun.shadow.mapSize.set(this.shadowMapSize, this.shadowMapSize);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 180;
    sun.shadow.camera.left = -this.extent;
    sun.shadow.camera.right = this.extent;
    sun.shadow.camera.top = this.extent;
    sun.shadow.camera.bottom = -this.extent;
    sun.shadow.bias = -0.0009;
    sun.shadow.normalBias = 0.02;
    group.add(sun);
    group.add(sun.target);
    this.sun = sun;

    const hemi = new THREE.HemisphereLight(0xbcd2e8, 0x8a6a3e, 0.85);
    group.add(hemi);
    this.hemi = hemi;

    const bounce = new THREE.DirectionalLight(0xffb877, 0.35);
    bounce.position.set(30, 8, -25);
    group.add(bounce);
    this.bounce = bounce;

    return group;
  }

  /** keep the shadow frustum centred on whatever the player is looking at */
  follow(x, z) {
    if (!this.sun) return;
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x - 38, 46, z + 26);
    this.sun.target.updateMatrixWorld();
  }

  setQuality({ shadows, shadowMapSize }) {
    if (!this.sun) return;
    if (typeof shadows === 'boolean') {
      this.shadows = shadows;
      this.sun.castShadow = shadows;
    }
    if (shadowMapSize && shadowMapSize !== this.shadowMapSize) {
      this.shadowMapSize = shadowMapSize;
      this.sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
  }

  dispose() {
    this.sun = null;
    this.hemi = null;
    this.bounce = null;
  }
}

export default Lighting;
