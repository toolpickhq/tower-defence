/**
 * towers/models.js — the ten guardians as three.js meshes.
 *
 * Every tower is built from primitives so there are no asset downloads and
 * the silhouette is readable from the play camera. Each returns a group
 * with named parts: `turret` (what turns) and `muzzle` (where the flash
 * and the tracer start), plus optional `rotor` for the drone pad.
 */

import * as THREE from 'three';

const MAT = {
  stone: () => new THREE.MeshStandardMaterial({ color: 0x9b8a6e, roughness: 0.82, metalness: 0.18 }),
  dark: () => new THREE.MeshStandardMaterial({ color: 0x4a4136, roughness: 0.7, metalness: 0.55 }),
  metal: () => new THREE.MeshStandardMaterial({ color: 0x6b7168, roughness: 0.55, metalness: 0.8 }),
  sandbag: () => new THREE.MeshStandardMaterial({ color: 0xb9a077, roughness: 0.95, metalness: 0.02 }),
  gold: () => new THREE.MeshStandardMaterial({ color: 0xc9a15c, roughness: 0.35, metalness: 0.9 }),
  glow: (hex) => new THREE.MeshStandardMaterial({
    color: hex, emissive: new THREE.Color(hex), emissiveIntensity: 1.5, roughness: 0.4, metalness: 0.3,
  }),
};

function mesh(geo, mat, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** the shared base every tower stands on */
function basePlate(radius = 1.35) {
  const base = mesh(new THREE.CylinderGeometry(radius, radius * 1.18, 0.7, 10), MAT.stone());
  base.position.y = 0.35;
  return base;
}

/* ------------------------------------------------------------------ *
 * each builder returns { group, turret, muzzle }
 * ------------------------------------------------------------------ */

const BUILDERS = {
  hmg(def) {
    const group = new THREE.Group();
    group.add(basePlate(1.5));
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      const bag = mesh(new THREE.BoxGeometry(0.85, 0.42, 0.5), MAT.sandbag());
      bag.position.set(Math.cos(a) * 1.15, 0.55, Math.sin(a) * 1.15);
      bag.rotation.y = -a;
      group.add(bag);
    }
    const post = mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 8), MAT.dark());
    post.position.y = 1.05;
    group.add(post);

    const turret = new THREE.Group();
    turret.position.y = 1.5;
    const body = mesh(new THREE.BoxGeometry(0.7, 0.45, 0.6), MAT.dark());
    turret.add(body);
    for (const s of [-0.18, 0.18]) {
      const barrel = mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.7, 8), MAT.gold());
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(s, 0.05, 0.85);
      turret.add(barrel);
    }
    const sight = mesh(new THREE.BoxGeometry(0.22, 0.22, 0.3), MAT.glow(def.color));
    sight.position.set(0, 0.22, -0.1);
    turret.add(sight);
    group.add(turret);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.05, 1.75);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },

  sniper(def) {
    const group = new THREE.Group();
    group.add(basePlate(1.4));
    const lower = mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), MAT.stone());
    lower.position.y = 1.45;
    group.add(lower);
    const upper = mesh(new THREE.BoxGeometry(1.15, 1.3, 1.15), MAT.metal());
    upper.position.y = 2.85;
    group.add(upper);

    const turret = new THREE.Group();
    turret.position.y = 3.35;
    const barrel = mesh(new THREE.CylinderGeometry(0.1, 0.13, 2.4, 8), MAT.gold());
    barrel.rotation.x = Math.PI / 2.1;
    barrel.position.set(0, 0.1, 1.0);
    turret.add(barrel);
    const scope = mesh(new THREE.BoxGeometry(0.3, 0.3, 0.34), MAT.glow(def.color));
    scope.position.set(0, 0.3, 0.2);
    turret.add(scope);
    group.add(turret);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.2, 2.2);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },

  mortar(def) {
    const group = new THREE.Group();
    group.add(basePlate(1.45));
    const plate = mesh(new THREE.CylinderGeometry(1.3, 1.45, 0.35, 14), MAT.dark());
    plate.position.y = 0.55;
    group.add(plate);

    const turret = new THREE.Group();
    turret.position.y = 0.9;
    const tube = mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.9, 10), MAT.metal());
    tube.rotation.x = -0.5;
    tube.position.set(0, 0.65, -0.1);
    turret.add(tube);
    const ring = mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 16), MAT.gold());
    ring.rotation.x = Math.PI / 2.6;
    ring.position.set(0, 0.15, 0.35);
    turret.add(ring);
    group.add(turret);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 1.5, 0.6);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },

  mlrs(def) {
    const group = new THREE.Group();
    group.add(basePlate(1.5));
    const bed = mesh(new THREE.BoxGeometry(1.9, 0.55, 1.3), MAT.dark());
    bed.position.y = 0.95;
    group.add(bed);
    for (const s of [-0.85, 0.85]) {
      for (const z of [-0.5, 0.5]) {
        const wheel = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.24, 10), MAT.dark());
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(s, 0.35, z);
        group.add(wheel);
      }
    }

    const turret = new THREE.Group();
    turret.position.y = 1.3;
    const rack = mesh(new THREE.BoxGeometry(1.5, 1.0, 1.2), MAT.metal());
    rack.rotation.x = -0.32;
    turret.add(rack);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const tube = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 8), MAT.glow(def.color));
        tube.rotation.x = Math.PI / 2 - 0.32;
        tube.position.set(-0.45 + c * 0.45, 0.35 + r * 0.05, 0.55 - r * 0.4);
        turret.add(tube);
      }
    }
    group.add(turret);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.5, 0.8);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },

  laser(def) {
    const group = new THREE.Group();
    group.add(basePlate(1.35));
    const block = mesh(new THREE.BoxGeometry(1.5, 1.1, 1.5), MAT.metal());
    block.position.y = 1.25;
    group.add(block);
    for (let i = 0; i < 5; i++) {
      const fin = mesh(new THREE.BoxGeometry(1.9, 0.07, 0.5), MAT.gold());
      fin.position.set(0, 1.5 + i * 0.28, 0.9);
      group.add(fin);
    }

    const turret = new THREE.Group();
    turret.position.y = 2.0;
    const barrel = mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.6, 14), MAT.metal());
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.4;
    turret.add(barrel);
    const lens = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 18), MAT.glow(def.color));
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 1.25;
    turret.add(lens);
    group.add(turret);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0, 1.4);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },

  tesla(def) {
    const group = new THREE.Group();
    group.add(basePlate(1.3));
    const drum = mesh(new THREE.CylinderGeometry(0.9, 1.15, 1.2, 12), MAT.metal());
    drum.position.y = 1.2;
    group.add(drum);

    const turret = new THREE.Group();
    turret.position.y = 1.8;
    for (let i = 0; i < 5; i++) {
      const coil = mesh(new THREE.TorusGeometry(0.75 - i * 0.08, 0.08, 8, 18), i % 2 ? MAT.gold() : MAT.glow(def.color));
      coil.rotation.x = Math.PI / 2;
      coil.position.y = i * 0.42;
      turret.add(coil);
    }
    const tip = mesh(new THREE.SphereGeometry(0.4, 14, 12), MAT.glow(def.color));
    tip.position.y = 2.45;
    turret.add(tip);
    group.add(turret);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 2.45, 0);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },

  flame(def) {
    const group = new THREE.Group();
    group.add(basePlate(1.4));
    for (const s of [-0.6, 0.6]) {
      const tank = mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.5, 12), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.6, metalness: 0.6 }));
      tank.position.set(s, 1.25, -0.25);
      group.add(tank);
    }
    const frame = mesh(new THREE.BoxGeometry(1.7, 0.4, 1.0), MAT.dark());
    frame.position.y = 0.75;
    group.add(frame);

    const turret = new THREE.Group();
    turret.position.y = 1.1;
    const nozzle = mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.5, 8), MAT.gold());
    nozzle.rotation.x = Math.PI / 2.2;
    nozzle.position.set(0, 0.25, 0.95);
    turret.add(nozzle);
    const pilot = mesh(new THREE.SphereGeometry(0.22, 10, 8), MAT.glow(def.color));
    pilot.position.set(0, 0.62, 1.55);
    turret.add(pilot);
    group.add(turret);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.62, 1.75);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },

  aaLight(def) {
    return BUILDERS.aaBase(def, 0.78);
  },

  aaHeavy(def) {
    return BUILDERS.aaBase(def, 1.22);
  },

  aaBase(def, scale = 1) {
    const group = new THREE.Group();
    group.add(basePlate(1.35));
    const body = mesh(new THREE.BoxGeometry(1.6, 0.9, 1.5), MAT.metal());
    body.position.y = 1.1;
    group.add(body);
    const post = mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.0, 8), MAT.dark());
    post.position.y = 1.95;
    group.add(post);

    const turret = new THREE.Group();
    turret.position.y = 2.35;
    const dish = mesh(new THREE.SphereGeometry(0.85, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), MAT.gold());
    dish.material.side = THREE.DoubleSide;
    dish.rotation.x = -0.9;
    turret.add(dish);
    for (const [dx, dz] of [[-0.45, 0.35], [0.45, 0.35], [-0.45, -0.35], [0.45, -0.35]]) {
      const tube = mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.1, 8), MAT.glow(def.color));
      tube.rotation.x = -0.25;
      tube.position.set(dx, 0.15, dz);
      turret.add(tube);
    }
    group.add(turret);
    group.scale.setScalar(scale);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.3, 0.7);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },

  smoke(def) {
    const group = new THREE.Group();
    group.add(basePlate(1.4));
    const box = mesh(new THREE.BoxGeometry(1.7, 0.7, 1.3), MAT.metal());
    box.position.y = 0.9;
    group.add(box);
    for (let i = 0; i < 3; i++) {
      const can = mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.5, 12), new THREE.MeshStandardMaterial({ color: 0x8b939a, roughness: 0.6, metalness: 0.5 }));
      can.position.set(-0.55 + i * 0.55, 1.75, -0.1);
      group.add(can);
      const cap = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8), MAT.gold());
      cap.position.set(-0.55 + i * 0.55, 2.55, -0.1);
      group.add(cap);
    }

    const turret = new THREE.Group();
    turret.position.y = 1.2;
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.55 + i * 0.18, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xcfd4d6, roughness: 1, metalness: 0, transparent: true, opacity: 0.34 - i * 0.06 })
      );
      puff.position.set(Math.sin(i * 1.7) * 0.3, 1.8 + i * 0.62, Math.cos(i * 1.3) * 0.3);
      turret.add(puff);
    }
    group.add(turret);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 2.2, 0.4);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },

  mine(def) {
    const group = new THREE.Group();
    group.add(basePlate(1.5));
    const disc = mesh(new THREE.CylinderGeometry(1.3, 1.35, 0.28, 16), new THREE.MeshStandardMaterial({ color: 0x4d5248, roughness: 0.85, metalness: 0.4 }));
    disc.position.y = 0.4;
    group.add(disc);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const prong = mesh(new THREE.ConeGeometry(0.1, 0.5, 5), MAT.glow(def.color));
      prong.position.set(Math.cos(a) * 0.95, 0.7, Math.sin(a) * 0.95);
      group.add(prong);
    }
    const core = mesh(new THREE.SphereGeometry(0.26, 12, 10), MAT.glow(def.color));
    core.position.y = 0.75;
    group.add(core);

    const turret = new THREE.Group();
    group.add(turret);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.8, 0);
    turret.add(muzzle);
    return { group, turret, muzzle };
  },
};

/**
 * build one tower model.
 * @param {object} def tower definition from core/config.js
 * @param {number} scale world scale for the model
 */
export function buildTowerModel(def, scale = 1.6) {
  const builder = BUILDERS[def.key] || BUILDERS.hmg;
  const { group, turret, muzzle } = builder(def);
  group.name = `tower:${def.key}`;
  group.scale.setScalar(scale);
  group.userData = { key: def.key, turret, muzzle, def };
  return group;
}

export const TOWER_BUILDERS = BUILDERS;
export default buildTowerModel;
