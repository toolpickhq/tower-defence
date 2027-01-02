/**
 * enemies/models.js — one silhouette per raider type.
 *
 * Until now every type was the same capsule in a different colour, so a
 * runner, a raider and a scarab were told apart only by hue. At play zoom that
 * reads as "beige domes". Each type now gets its own shape built from a few
 * primitives: a helmet and shoulders, a shell with horns, a hooded cone, rotor
 * arms, a tail boom. The silhouette is what the player recognises; the colour
 * is what confirms it.
 *
 * The builder returns the group plus the one mesh that carries the unit's
 * colour, so status effects can tint a single material.
 */

import * as THREE from 'three';

/* shared geometry: built once, reused by every unit of every type */
const GEO = {
  capsule: new THREE.CapsuleGeometry(0.42, 0.7, 4, 8),
  octa: new THREE.OctahedronGeometry(0.55, 0),
  box: new THREE.BoxGeometry(0.5, 0.4, 0.3),
  thin: new THREE.BoxGeometry(0.9, 0.1, 0.12),
  cone: new THREE.ConeGeometry(0.3, 0.7, 6),
  horn: new THREE.ConeGeometry(0.14, 0.6, 5),
  sphere: new THREE.SphereGeometry(0.5, 10, 8),
  disc: new THREE.CylinderGeometry(0.55, 0.55, 0.05, 12),
  shell: new THREE.SphereGeometry(0.62, 12, 8),
  hood: new THREE.ConeGeometry(0.52, 1.35, 7),
  spike: new THREE.ConeGeometry(0.1, 0.45, 5),
};

/** dark hardware colour shared by every secondary part */
function metal() {
  return new THREE.MeshStandardMaterial({ color: 0x2f2822, roughness: 0.8, metalness: 0.35 });
}

function part(geo, mat, x, y, z, sx, sy, sz, rotX = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  if (rotX) m.rotation.x = rotX;
  m.castShadow = true;
  return m;
}

/**
 * Build the body for one enemy type.
 * @param {string} key enemy key from ENEMIES
 * @param {number} S body scale for this unit
 * @param {THREE.Material} bodyMat the unit's own colour material
 * @returns {{root: THREE.Group, body: THREE.Mesh}}
 */
export function buildEnemyModel(key, S, bodyMat) {
  const root = new THREE.Group();
  const dark = metal();
  let body;

  switch (key) {
    case 'runner': {
      // small, light, leaning forward with a crest along the back
      body = part(GEO.capsule, bodyMat, 0, 0, 0, S * 0.78, S * 0.8, S * 0.95);
      body.rotation.x = 0.26;
      root.add(body);
      // a long low crest makes a small arrow of a silhouette
      root.add(part(GEO.cone, bodyMat, 0, S * 0.42, -S * 0.5, S * 0.4, S * 1.0, S * 0.4, 0.9));
      root.add(part(GEO.thin, dark, 0, -S * 0.1, S * 0.5, S * 0.3, S * 0.4, S * 0.7));
      break;
    }

    case 'scarab': {
      // wide low shell with two horns at the front
      body = part(GEO.capsule, bodyMat, 0, 0, 0, S * 1.5, S * 0.5, S * 1.3);
      root.add(body);
      root.add(part(GEO.shell, bodyMat, 0, S * 0.06, 0, S * 1.3, S * 0.36, S * 1.15));
      root.add(part(GEO.horn, bodyMat, -S * 0.34, S * 0.02, S * 0.72, S * 1.1, S * 1.1, S * 1.1, -1.25));
      root.add(part(GEO.horn, bodyMat, S * 0.34, S * 0.02, S * 0.72, S * 1.1, S * 1.1, S * 1.1, -1.25));
      break;
    }

    case 'brute': {
      // heavy frame, broad shoulders, a crest on the helmet
      body = part(GEO.capsule, bodyMat, 0, 0, 0, S * 1.15, S * 1.05, S * 1.1);
      root.add(body);
      // broad shoulder blocks: a wide T from above
      root.add(part(GEO.box, bodyMat, -S * 0.78, S * 0.3, 0, S * 1.5, S * 1.5, S * 1.4));
      root.add(part(GEO.box, bodyMat, S * 0.78, S * 0.3, 0, S * 1.5, S * 1.5, S * 1.4));
      root.add(part(GEO.sphere, bodyMat, 0, S * 0.66, 0, S * 0.66, S * 0.56, S * 0.66));
      root.add(part(GEO.spike, bodyMat, 0, S * 1.0, 0, S * 1.2, S * 1.9, S * 1.2));
      break;
    }

    case 'wraith': {
      // no legs: a hooded cone that floats
      // tall and narrow: a spear of a silhouette, unlike every other unit
      body = part(GEO.hood, bodyMat, 0, 0, 0, S * 0.82, S * 1.6, S * 0.82);
      root.add(body);
      root.add(part(GEO.sphere, bodyMat, 0, S * 0.5, 0, S * 0.5, S * 0.4, S * 0.5));
      root.add(part(GEO.spike, bodyMat, 0, S * 1.05, 0, S * 0.9, S * 1.6, S * 0.9));
      break;
    }

    case 'drone': {
      // four rotor arms around a small core
      body = part(GEO.octa, bodyMat, 0, 0, 0, S * 0.8, S * 0.8, S * 0.8);
      root.add(body);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const arm = part(GEO.thin, bodyMat, Math.cos(a) * S * 0.9, S * 0.06, Math.sin(a) * S * 0.9, S * 1.5, S * 0.35, S * 0.35);
        arm.rotation.y = -a;
        root.add(arm);
        root.add(part(GEO.disc, bodyMat, Math.cos(a) * S * 1.5, S * 0.1, Math.sin(a) * S * 1.5, S * 1.1, S * 0.5, S * 1.1));
      }
      break;
    }

    case 'gunship': {
      // a long body, a tail boom and a main rotor
      body = part(GEO.octa, bodyMat, 0, 0, 0, S * 1.15, S * 0.8, S * 1.35);
      root.add(body);
      // long tail boom plus a wide rotor: a helicopter reads from above
      root.add(part(GEO.thin, bodyMat, 0, 0, -S * 1.6, S * 0.6, S * 0.4, S * 2.6));
      root.add(part(GEO.disc, bodyMat, 0, S * 0.5, 0, S * 2.2, S * 0.7, S * 2.2));
      root.add(part(GEO.box, bodyMat, -S * 0.9, -S * 0.1, S * 0.2, S * 1.3, S * 0.45, S * 1.0));
      root.add(part(GEO.box, bodyMat, S * 0.9, -S * 0.1, S * 0.2, S * 1.3, S * 0.45, S * 1.0));
      break;
    }

    case 'boss_warden':
    case 'boss_colossus':
    case 'boss_tyrant':
    case 'boss_king': {
      // A boss has to be the thing you notice before the bar. Seen from 52°
      // above, a wide slab reads as scenery, so this is built as a column:
      // narrow torso, heavy skirt at the feet, a raised weapon arm and a
      // crest that stands a full body above every raider's head.
      body = part(GEO.capsule, bodyMat, 0, 0, 0, S * 0.74, S * 1.15, S * 0.8);
      root.add(body);
      // skirt: mass at the feet, wider than the shoulders
      root.add(part(GEO.cone, bodyMat, 0, -S * 0.55, 0, S * 1.05, S * 0.7, S * 1.05));
      // pauldrons, kept narrow so the outline stays a column
      root.add(part(GEO.box, bodyMat, -S * 0.6, S * 0.45, 0, S * 0.78, S * 0.55, S * 0.95));
      root.add(part(GEO.box, bodyMat, S * 0.6, S * 0.45, 0, S * 0.78, S * 0.55, S * 0.95));
      // head sunk between the shoulders
      root.add(part(GEO.sphere, bodyMat, 0, S * 0.92, 0, S * 0.44, S * 0.4, S * 0.44));
      // crest: two horns standing above every raider's head
      root.add(part(GEO.spike, bodyMat, -S * 0.24, S * 1.12, 0, S * 0.62, S * 0.85, S * 0.62));
      root.add(part(GEO.spike, bodyMat, S * 0.24, S * 1.12, 0, S * 0.62, S * 0.85, S * 0.62));
      // raised weapon arm on the right
      root.add(part(GEO.box, dark, S * 0.76, S * 0.72, S * 0.1, S * 0.32, S * 1.1, S * 0.32));
      root.add(part(GEO.box, dark, S * 0.76, S * 1.24, S * 0.34, S * 0.44, S * 0.26, S * 0.88));
      // shield plate held forward on the left arm
      root.add(part(GEO.box, dark, -S * 0.9, S * 0.3, S * 0.36, S * 0.3, S * 1.1, S * 1.0));
      // squashed a little vertically so the crest clears the top of the frame
      // where the gate sits, without losing the column silhouette
      root.scale.set(1, 0.66, 1);
      break;
    }

    default: {
      // raider: helmet, shoulder plates, a rifle across the chest
      body = part(GEO.capsule, bodyMat, 0, 0, 0, S, S * 1.05, S);
      root.add(body);
      root.add(part(GEO.sphere, bodyMat, 0, S * 0.62, 0, S * 0.66, S * 0.58, S * 0.66));
      root.add(part(GEO.box, bodyMat, -S * 0.5, S * 0.34, 0, S * 1.0, S * 1.0, S * 1.2));
      root.add(part(GEO.box, bodyMat, S * 0.5, S * 0.34, 0, S * 1.0, S * 1.0, S * 1.2));
      // a rifle poking forward: the human silhouette
      root.add(part(GEO.thin, bodyMat, 0, S * 0.1, S * 0.62, S * 1.4, S * 0.32, S * 0.9));
      break;
    }
  }

  return { root, body };
}

export default buildEnemyModel;
