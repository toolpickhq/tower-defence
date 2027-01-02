/**
 * world/sky.js — gradient sky dome plus the haze colour the fog uses.
 * The dome rides with the camera so the horizon never shows an edge.
 */

import * as THREE from 'three';

const VERT = `
varying float vH;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vH = normalize(wp.xyz).y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = `
varying float vH;
uniform vec3 topColor;
uniform vec3 midColor;
uniform vec3 horizonColor;
uniform float midBias;
void main() {
  float t = clamp(vH * 1.15 + 0.12, 0.0, 1.0);
  vec3 c = mix(horizonColor, midColor, smoothstep(0.0, midBias, t));
  c = mix(c, topColor, smoothstep(midBias, 0.95, t));
  gl_FragColor = vec4(c, 1.0);
}`;

export class Sky {
  constructor({ radius = 220, colors = {} } = {}) {
    this.colors = {
      top: new THREE.Color(colors.top ?? 0x1d3a63),
      mid: new THREE.Color(colors.mid ?? 0xb9773c),
      horizon: new THREE.Color(colors.horizon ?? 0xf0d3a2),
    };
    this.midBias = colors.midBias ?? 0.42;
    this.mesh = null;
  }

  build() {
    const geo = new THREE.SphereGeometry(220, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: this.colors.top },
        midColor: { value: this.colors.mid },
        horizonColor: { value: this.colors.horizon },
        midBias: { value: this.midBias },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'sky';
    this.mesh.frustumCulled = false;
    return this.mesh;
  }

  /** the fog colour that makes the far ground melt into the horizon */
  hazeColor() {
    return this.colors.horizon.clone().lerp(this.colors.mid, 0.25);
  }

  follow(camera) {
    if (!this.mesh) return;
    this.mesh.position.copy(camera.position);
  }

  dispose() {
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
    }
    this.mesh = null;
  }
}

export default Sky;
