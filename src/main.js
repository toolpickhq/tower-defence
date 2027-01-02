/**
 * main.js — wires the modules into a running game.
 *
 * This is the only file that knows about all of them. Everything it needs
 * from a module comes through that module's public index.
 */

import * as THREE from 'three';
import { Engine } from './core/engine.js';
import { Loop } from './core/loop.js';
import { bus, EVENTS } from './core/events.js';
import { TOWERS, ECONOMY, WORLD, WAVES, ABILITIES } from './core/config.js';
import { dist } from './core/math.js';
import { World } from './world/index.js';
import { Tower } from './towers/turrets.js';
import { ProjectileManager } from './towers/projectiles.js';
import { EnemyManager } from './enemies/manager.js';
import { WaveDirector, WAVE_STATE } from './waves/director.js';
import { AbilityManager } from './abilities/index.js';
import { UI } from './ui/index.js';
import { SaveStore } from './save/index.js';
import { SaveSlots } from './save/slots.js';
import { AudioBus } from './audio/index.js';
import { FX } from './fx/index.js';

const state = {
  gold: ECONOMY.startingGold,
  lives: 20,
  wave: 0,
  kills: 0,
  speed: 1,
  running: false,
  over: false,
  selected: null,
  placement: null,   // { key, valid, x, z }
};

const ui = new UI(document.getElementById('app'));
const save = new SaveStore();
const slots = new SaveSlots();
const audio = new AudioBus({ enabled: save.getSetting('sound') });
const engine = new Engine(ui.el.canvas, { quality: save.getSetting('quality') });

const world = new World(engine.scene, { seed: 1337 }).build();
engine.scene.fog.color.copy(world.sky.hazeColor());

const fx = new FX(engine.scene, engine.camera);
fx.ambientDust(70);

const enemies = new EnemyManager(engine.scene, world.road);
enemies.setCamera(engine.camera);
const projectiles = new ProjectileManager(engine.scene, {
  onHit: (p, point) => {
    const enemy = p.targetId != null ? enemies.lookup(p.targetId) : nearestEnemy(point.x, point.z, 1.2);
    fx.impact({ x: point.x, y: point.y + 0.4, z: point.z }, p.color || 0xffc46a, 1);
    if (enemy && enemy.alive) {
      enemy.applyDamage(p.damage, 'tower');
      if (p.effect === 'blind') enemy.applyBlind(5);
    }
  },
  onExplode: (p, point) => {
    audio.explosion();
    fx.explosion({ x: point.x, y: point.y, z: point.z }, Math.max(2.4, p.aoe * 0.7), p.color || 0xff8a3c);
    for (const enemy of enemies.list) {
      if (!enemy.alive) continue;
      if (dist(enemy.x, enemy.z, point.x, point.z) <= p.aoe) enemy.applyDamage(p.damage, 'tower');
    }
  },
});

const towers = [];

/* the ring under the tower you clicked */
const selectRing = new THREE.Mesh(
  new THREE.RingGeometry(2.0, 2.5, 36),
  new THREE.MeshBasicMaterial({ color: 0xe2b357, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
);
selectRing.rotation.x = -Math.PI / 2;
selectRing.visible = false;
engine.scene.add(selectRing);
let pickedTower = null;
let rateBoost = { factor: 1, timer: 0 };
let goldBoost = { factor: 1, timer: 0 };
let shield = 0;

const wavesOverride = parseInt(new URLSearchParams(location.search).get('waves') || '0', 10) || 0;

const director = new WaveDirector({
  spawn: (key, opts) => enemies.spawn(key, opts),
  enemyCount: () => enemies.alive.length,
  difficulty: save.getSetting('difficulty'),
  totalOverride: wavesOverride,
});

const abilities = new AbilityManager({
  damageArea: (x, z, radius, amount) => {
    audio.explosion();
    for (const e of enemies.list) {
      if (e.alive && dist(e.x, e.z, x, z) <= radius) e.applyDamage(amount, 'ability');
    }
  },
  slowAll: (factor, duration) => {
    for (const e of enemies.list) if (e.alive) e.applySlow(factor, duration);
  },
  healLives: (n) => { state.lives = Math.min(30, state.lives + n); },
  goldMultiplier: (factor, duration) => { goldBoost = { factor, timer: duration }; },
  towerRate: (factor, duration) => { rateBoost = { factor, timer: duration }; },
  shieldGate: (amount) => { shield += amount; },
  spawnGuardian: () => {},
});

/* ---------------- placement ---------------- */

const aimPoint = { x: 0, z: 0 };

function groundAt(ev) {
  const p = engine.screenToGround(ev.clientX, ev.clientY);
  if (p) { aimPoint.x = p.x; aimPoint.z = p.z; }
  return p;
}

function validSpot(x, z, def) {
  if (!world.terrain) return false;
  const dRoad = world.terrain.distanceToRoad(x, z);
  if (dRoad < WORLD.roadWidth + 1.6) return false;
  if (Math.abs(x) > 60 || Math.abs(z) > 60) return false;
  for (const t of towers) if (dist(t.x, t.z, x, z) < 4.2) return false;
  return true;
}

function placeTower(key, x, z) {
  const def = TOWERS.find((t) => t.key === key);
  if (!def) return false;
  if (state.gold < def.cost) { audio.deny(); ui.toast('ذهب غير كافٍ'); return false; }
  if (!validSpot(x, z, def)) { audio.deny(); ui.toast('لا يمكن البناء هنا'); return false; }
  const tower = new Tower(def, x, z, { y: world.terrain.height(x, z), scale: WORLD.towerScale });
  engine.scene.add(tower.model);
  towers.push(tower);
  state.gold -= def.cost;
  audio.click();
  bus.emit(EVENTS.TOWER_BUILT, { tower });
  return true;
}

/* ---------------- campaigns: snapshot and restore ---------------- */

/** what a save keeps: the board between waves, never live objects */
function snapshotCampaign() {
  return {
    difficulty: save.getSetting('difficulty'),
    wave: state.wave,
    lives: state.lives,
    kills: state.kills,
    gold: state.gold,
    towers: towers.map((t) => ({ key: t.def.key, level: t.level, x: t.x, z: t.z })),
  };
}

function clearTowers() {
  for (const t of towers) engine.scene.remove(t.model);
  towers.length = 0;
}

/** rebuild the board from a snapshot; returns false if it cannot be applied */
function restoreCampaign(snap) {
  if (!snap || !Array.isArray(snap.towers)) return false;
  clearTowers();
  enemies.clear();
  state.gold = Math.max(0, Number(snap.gold) || 0);
  state.lives = Math.max(1, Number(snap.lives) || 20);
  state.kills = Math.max(0, Number(snap.kills) || 0);
  state.selected = null;
  state.over = false;
  state.running = true;
  save.setSetting('difficulty', snap.difficulty || 'normal');
  director.setDifficulty(snap.difficulty || 'normal');
  for (const rec of snap.towers) {
    const def = TOWERS.find((t) => t.key === rec.key);
    if (!def) continue;
    const tower = new Tower(def, rec.x, rec.z, {
      y: world.terrain.height(rec.x, rec.z),
      scale: WORLD.towerScale,
      level: rec.level || 1,
    });
    engine.scene.add(tower.model);
    towers.push(tower);
  }
  deselectTower();
  director.resumeAt(snap.wave || 0);
  state.wave = director.waveIndex;
  abilities.unlockForWave(Math.max(1, director.waveIndex));
  ui.renderAbilities(abilities.list());
  syncUi();
  return true;
}

const saveHandlers = {
  onSave: (id) => {
    if (!state.running || state.over) { ui.toast('الحفظ متاح أثناء الحملة'); return; }
    if (slots.save(id, snapshotCampaign())) ui.toast('تم الحفظ');
    else ui.toast('تعذّر الحفظ');
    refreshSaves();
  },
  onLoad: (id) => {
    const snap = slots.get(id);
    if (!snap) { ui.toast('الخانة فاضية'); return; }
    if (!restoreCampaign(snap)) { ui.toast('ملف الحفظ غير صالح'); return; }
    ui.saves.close();
    audio.click();
    ui.toast('تم التحميل · الموجة التالية جاهزة');
  },
  onDelete: (id) => {
    slots.remove(id);
    refreshSaves();
  },
  onClose: () => {},
};

function refreshSaves() {
  ui.openSaves(slots.list(), saveHandlers, state.running && !state.over);
}

ui.onSaves(() => refreshSaves());

/* ---------------- a clicked tower: upgrade, sell, close ---------------- */

function selectTower(tower) {
  pickedTower = tower;
  selectRing.position.set(tower.x, tower.y + 0.06, tower.z);
  selectRing.visible = true;
  ui.showTower(tower, {
    onUpgrade: (t) => {
      if (t.maxed) return;
      if (state.gold < t.upgradeCost) { audio.deny(); ui.toast('ذهب غير كافٍ للترقية'); return; }
      state.gold -= t.upgradeCost;
      t.upgrade();
      audio.click();
      ui.updateTower(t, state.gold);
      syncUi();
    },
    onSell: (t) => {
      state.gold += t.sellValue;
      engine.scene.remove(t.model);
      if (t.dispose) t.dispose();
      const i = towers.indexOf(t);
      if (i >= 0) towers.splice(i, 1);
      audio.click();
      ui.toast(`بيع ${t.def.name} · +${t.sellValue} ذهب`);
      deselectTower();
      syncUi();
    },
    onClose: () => { pickedTower = null; selectRing.visible = false; },
  });
  ui.updateTower(tower, state.gold);
}

function deselectTower() {
  pickedTower = null;
  selectRing.visible = false;
  ui.hideTower();
}

function towerNear(x, z, radius = 3.2) {
  let best = null;
  let bestD = radius;
  for (const t of towers) {
    const d = dist(t.x, t.z, x, z);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

ui.onTowerPick((key) => {
  state.selected = state.selected === key ? null : key;
  audio.click();
});

engine.canvas.addEventListener('pointermove', (ev) => {
  const p = engine.screenToGround(ev.clientX, ev.clientY);
  if (p) { aimPoint.x = p.x; aimPoint.z = p.z; }
});

engine.canvas.addEventListener('pointerdown', (ev) => {
  if (!state.running || state.over) return;
  const point = groundAt(ev);
  if (!point) return;
  if (state.selected) { placeTower(state.selected, point.x, point.z); return; }
  const hit = towerNear(point.x, point.z);
  if (hit) selectTower(hit);
  else deselectTower();
});

engine.canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  engine.zoomBy(ev.deltaY > 0 ? -1 : 1);
}, { passive: false });

/* ---------------- combat wiring ---------------- */

bus.on(EVENTS.TOWER_FIRE, ({ tower, target, damage, def }) => {
  audio.shot(def.projectile);
  const muzzle = tower.muzzleWorld();
  fx.muzzleFlash(muzzle, def.color);
  if (def.projectile === 'sniper' || def.projectile === 'beam' || def.projectile === 'bullet') {
    fx.tracer(muzzle, { x: target.x, y: 1, z: target.z }, def.color, def.projectile === 'sniper' ? 0.14 : 0.07);
  }
  if (def.projectile === 'flame') fx.dust({ x: muzzle.x, y: muzzle.y, z: muzzle.z }, 0xff9a4a);
  projectiles.fire(tower, target, damage);
  if (def.projectile === 'flame' && target.alive) target.applyBurn(4, 2.5);
});

bus.on(EVENTS.ENEMY_DIED, ({ enemy }) => {
  fx.deathBurst({ x: enemy.x, y: enemy.y, z: enemy.z }, 0xd9a878);
  fx.dust({ x: enemy.x, y: enemy.y, z: enemy.z });
  state.kills++;
  const reward = Math.round(enemy.reward * (goldBoost.factor || 1));
  state.gold += reward;
  director.onEnemyKilled();

  if (enemy.def && enemy.def.boss) {
    // a boss death is the loudest thing in the run: bigger burst, the camera
    // takes the hit, and the whole screen says what it paid
    fx.explosion({ x: enemy.x, y: enemy.y + 1, z: enemy.z }, 9, 0xffb066);
    fx.explosion({ x: enemy.x, y: enemy.y + 1.4, z: enemy.z }, 6, 0xff6a2a);
    engine.shake(2.4, 1.0);
    audio.explosion();
    director.bossAlive = null;
    engine.setCameraBias(1);
    ui.hideBoss();
    ui.toast(`سقط ${enemy.def.name} · +${reward} ذهب`);
    bus.emit(EVENTS.BOSS_DIED, { enemy, reward });
  }
});

bus.on(EVENTS.BOSS_SPAWN, ({ enemy }) => {
  ui.showBoss(enemy);
  engine.setCameraBias(0.78);        // pull back so the boss and its bar fit
  engine.shake(1.2, 0.7);
  audio.waveStart();
  ui.toast(`زعيم قادم: ${enemy.def.name}`);
});

bus.on(EVENTS.ENEMY_ESCAPED, ({ enemy }) => {
  fx.explosion({ x: enemy.x, y: enemy.y, z: enemy.z }, 2.2, 0xff6b4a);
  director.onEnemyLeaked();
  if (enemy.def && enemy.def.boss) { director.bossAlive = null; engine.setCameraBias(1); ui.hideBoss(); }
  if (shield > 0) { shield--; return; }
  state.lives--;
  if (state.lives <= 0) endRun(false);
});

bus.on(EVENTS.WAVE_END, ({ reward }) => {
  state.gold += reward;
  state.wave = director.waveIndex;
  abilities.unlockForWave(director.waveIndex);
  if (!state.over) slots.save('auto', snapshotCampaign());
  ui.toast(`انتهت الموجة ${director.waveIndex} · +${reward} ذهب`);
});

bus.on(EVENTS.WAVE_START, ({ wave }) => {
  state.wave = wave;
  audio.waveStart();
  abilities.unlockForWave(wave);
});

bus.on(EVENTS.GAME_WIN, () => endRun(true));

function endRun(win) {
  if (state.over) return;
  state.over = true;
  state.running = false;
  save.recordRun({ wave: director.waveIndex, win });
  ui.showEnd(win ? 'win' : 'lose', { wave: director.waveIndex, kills: state.kills, lives: state.lives });
}

function nearestEnemy(x, z, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const e of enemies.list) {
    if (!e.alive) continue;
    const d = dist(e.x, e.z, x, z);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

/* ---------------- start ---------------- */

ui.onAbility((key) => {
  const def = ABILITIES.find((a) => a.key === key);
  if (!def) return;
  const ctx = { x: aimPoint.x, z: aimPoint.z };
  if (abilities.use(key, ctx)) {
    audio.click();
    ui.toast(`استخدمت: ${def.name}`);
  } else {
    audio.deny();
  }
});

ui.onStartWave(() => {
  if (!state.running || state.over) return;
  if (director.state === WAVE_STATE.RUNNING) return;
  director.startWave();
});

ui.onSpeed(() => {
  state.speed = loop.cycleSpeed();
});

const loop = new Loop({
  onUpdate: (dt) => {
    if (!state.running || state.over) return;
    director.update(dt);
    enemies.update(dt);
    for (const t of towers) t.update(dt, enemies.list, { rateMultiplier: rateBoost.timer > 0 ? rateBoost.factor : 1 });
    projectiles.update(dt, (id) => enemies.lookup(id));
    fx.update(dt);
    abilities.update(dt);
    if (rateBoost.timer > 0) rateBoost.timer -= dt;
    if (goldBoost.timer > 0) goldBoost.timer -= dt;
  },
  onRender: (dt) => {
    world.update(engine.camera);
    engine.tickShake(dt);
    engine.render();
  },
});

function syncUi() {
  ui.update({
    lives: state.lives,
    gold: Math.round(state.gold),
    wave: state.wave,
    totalWaves: WAVES.total,
    speed: state.speed,
    selected: state.selected,
    startLabel: director.state === WAVE_STATE.RUNNING ? 'الموجة جارية' : (state.wave === 0 ? 'ابدأ الموجة الأولى' : 'الموجة التالية'),
    affordable: (def) => state.gold >= def.cost,
  });
  ui.updateAbilities(abilities.list());
  if (director.bossAlive && director.bossAlive.alive) ui.updateBoss(director.bossAlive);
  if (pickedTower) ui.updateTower(pickedTower, state.gold);
}
setInterval(syncUi, 150);

ui.showStart((difficulty) => {
  save.setSetting('difficulty', difficulty);
  const d = { easy: 1050, normal: 780, hard: 620 }[difficulty] ?? 780;
  state.gold = d;
  state.lives = { easy: 28, normal: 20, hard: 15 }[difficulty] ?? 20;
  state.running = true;
  director.setDifficulty(difficulty);
  ui.renderAbilities(abilities.list());
  ui.wireAbilityToggle();
  abilities.unlockForWave(1);
  audio.ensure();
  syncUi();
  ui.toast('ابنِ أبراجك بجانب الطريق ثم أطلق الموجة');
});

ui.onSettings(() => {
  ui.openSettings({
    sound: save.getSetting('sound'),
    volume: save.getSetting('volume'),
    quality: save.getSetting('quality'),
  }, {
    onChange: (key, value) => {
      if (key === 'sound') {
        save.setSetting('sound', value);
        audio.setEnabled(value);
        if (value) { audio.ensure(); audio.click(); }
      } else if (key === 'volume') {
        save.setSetting('volume', value);
        audio.setVolume(value);
      } else if (key === 'quality') {
        save.setSetting('quality', value);
        engine.setQuality(value);
      }
    },
    onResetProgress: () => {
      save.clear();
      audio.setEnabled(save.getSetting('sound'));
      ui.toast('تم تصفير التقدم والإعدادات');
    },
  });
});

loop.start();
window.__game = {
  state, towers, enemies, director, engine, world, projectiles, fx, placeTower, validSpot, endRun, abilities, ui,
  slots, snapshotCampaign, restoreCampaign,
  screenOf(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(engine.camera);
    const r = engine.canvas.getBoundingClientRect();
    return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height };
  },
  autoBuild(n = 6) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = 0.08 + i * 0.07;
      const p = world.road.pointAt(t);
      const tan = world.road.tangentAt(t);
      const side = i % 2 ? 5.5 : -5.5;
      const x = p.x - tan.z * side;
      const z = p.z + tan.x * side;
      if (placeTower('hmg', x, z)) out.push({ x, z });
    }
    return out;
  },
};
