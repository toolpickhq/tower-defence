/**
 * core/engine.js — three.js bootstrap: renderer, scene, camera, resize,
 * quality tiers and disposal.
 *
 * Nothing in here knows about towers, waves or the UI. The game asks the
 * engine for a scene and a camera and draws into them.
 */

import * as THREE from 'three';
import { RENDER, QUALITY, WORLD } from './config.js';
import { bus, EVENTS } from './events.js';
import { clamp } from './math.js';

export class Engine {
  constructor(canvas, { quality = 'high' } = {}) {
    this.canvas = canvas;
    this.qualityKey = QUALITY[quality] ? quality : 'high';
    this.quality = QUALITY[this.qualityKey];

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(this._dpr());
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = RENDER.exposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xd9a878, RENDER.fogNear, RENDER.fogFar);

    this.camera = new THREE.PerspectiveCamera(RENDER.cameraFov, 1, 0.5, 400);
    this.cameraTarget = new THREE.Vector3(-6, 2.5, 23);
    this.cameraBias = 1;      // eased toward _biasTarget each frame
    this._biasTarget = 1;
    this.cameraZoom = 1;
    this.cameraPitch = THREE.MathUtils.degToRad(RENDER.cameraPitchDeg);
    this.cameraYaw = RENDER.cameraYaw;

    /** @type {Map<string, {dispose:Function}>} */
    this.resources = new Map();
    this.size = { width: 1, height: 1 };
    this.clock = new THREE.Clock();

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', () => setTimeout(this._onResize, 180));

    this.resize();
    this.placeCamera();
    bus.emit(EVENTS.ENGINE_READY, { engine: this });
  }

  _dpr() {
    const cap = Math.min(this.quality.dprCap, RENDER.dprCap);
    return Math.min(window.devicePixelRatio || 1, cap);
  }

  aspect() {
    return Math.max(0.35, this.size.width / Math.max(1, this.size.height));
  }

  /** the camera distance that frames the battle at this aspect ratio */
  baseDistance() {
    const a = this.aspect();
    const d = RENDER.cameraDist;
    if (a >= 1.6) return d.wide;
    if (a >= 1.0) return d.square;
    if (a >= 0.7) return d.tall;
    return d.portrait;
  }

  placeCamera() {
    this.cameraBias += (this._biasTarget - this.cameraBias) * 0.08;
    const dist = this.baseDistance() / (this.cameraZoom * this.cameraBias);
    const { x, y, z } = this.cameraTarget;
    this.camera.position.set(
      x + Math.sin(this.cameraYaw) * dist * Math.cos(this.cameraPitch),
      y + Math.sin(this.cameraPitch) * dist,
      z + Math.cos(this.cameraYaw) * dist * Math.cos(this.cameraPitch)
    );
    this.camera.lookAt(this.cameraTarget);
  }

  /** pull the camera back while a boss is on the field (1 = normal framing) */
  setCameraBias(target) { this._biasTarget = target; }

  setZoom(zoom) {
    this.cameraZoom = clamp(zoom, RENDER.cameraZoom.min, RENDER.cameraZoom.max);
    this.placeCamera();
    return this.cameraZoom;
  }

  zoomBy(factor) {
    return this.setZoom(this.cameraZoom * (factor > 0 ? 1 + RENDER.cameraZoom.step : 1 - RENDER.cameraZoom.step));
  }

  /**
   * Kick the camera. The offset is applied on top of the framing every frame
   * and fades out, so nothing else has to know about it.
   */
  shake(strength = 0.8, seconds = 0.6) {
    const amp = Math.max(0, strength);
    if (this._shake && this._shake.amp > amp) return;   // keep the bigger kick
    this._shake = { t: seconds, dur: seconds, amp };
  }

  /** apply and decay the shake; call once per frame before rendering */
  tickShake(dt) {
    if (!this._shake) return;
    const sh = this._shake;
    sh.t -= dt;
    this.placeCamera();
    if (sh.t <= 0) { this._shake = null; return; }
    const k = sh.t / sh.dur;
    const a = sh.amp * k * k;
    this.camera.position.x += (Math.random() - 0.5) * a;
    this.camera.position.y += (Math.random() - 0.5) * a;
    this.camera.position.z += (Math.random() - 0.5) * a;
  }

  setCameraTarget(x, y, z) {
    this.cameraTarget.set(x, y, z);
    this.placeCamera();
  }

  resize() {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : { width: 800, height: 500 };
    const width = Math.max(200, Math.floor(rect.width));
    const height = Math.max(200, Math.floor(rect.height));
    this.size = { width, height };
    this.renderer.setPixelRatio(this._dpr());
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.placeCamera();
    bus.emit(EVENTS.ENGINE_RESIZE, { width, height, aspect: this.camera.aspect });
  }

  setQuality(key) {
    if (!QUALITY[key]) return this.qualityKey;
    this.qualityKey = key;
    this.quality = QUALITY[key];
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.resize();
    return key;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  /** keep a handle on anything that owns GPU memory so it can be freed */
  track(name, object) {
    this.resources.set(name, object);
    return object;
  }

  dispose(name) {
    const obj = this.resources.get(name);
    if (!obj) return false;
    if (obj.dispose) obj.dispose();
    this.resources.delete(name);
    return true;
  }

  disposeAll() {
    for (const [name, obj] of this.resources) {
      if (obj && obj.dispose) obj.dispose();
      this.resources.delete(name);
    }
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }

  /** screen point -> ground plane point, used by placement and picking */
  screenToGround(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, hit) ? hit : null;
  }
}

/** world bounds helper shared by terrain, road and placement code */
export const BOUNDS = {
  min: -WORLD.groundSize / 2,
  max: WORLD.groundSize / 2,
  contains(x, z) {
    return x >= this.min && x <= this.max && z >= this.min && z <= this.max;
  },
};

export default Engine;
