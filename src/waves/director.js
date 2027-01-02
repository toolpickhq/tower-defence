/**
 * waves/director.js — decides what spawns, when, and what the wave pays.
 *
 * The director owns the countdown between waves, the spawn queue and the
 * completion test. It never touches the scene: it asks a spawn callback to
 * create a unit and listens to the enemy manager for the live count.
 */

import { bus, EVENTS } from '../core/events.js';
import { WAVES, DIFFICULTIES, ENEMIES, bossForWave } from '../core/config.js';
import { Rng } from '../core/math.js';

export const WAVE_STATE = {
  IDLE: 'idle',
  COUNTDOWN: 'countdown',
  RUNNING: 'running',
  COMPLETE: 'complete',
};

export class WaveDirector {
  /**
   * @param {object} opts { spawn(key, opts), enemyCount(), difficulty }
   */
  constructor({ spawn, enemyCount, difficulty = 'normal', rng = new Rng(21), totalOverride = 0 } = {}) {
    this.totalOverride = totalOverride || 0;
    this.spawn = spawn;
    this.enemyCount = enemyCount || (() => 0);
    this.rng = rng;
    this.difficultyKey = difficulty;
    this.difficulty = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;

    this.waveIndex = 0;         // 0-based, 0..11
    this.state = WAVE_STATE.IDLE;
    this.countdown = WAVES.firstDelay;
    this.queue = [];            // { key, at }
    this.clock = 0;
    this.spawnedThisWave = 0;
    this.killedThisWave = 0;
    this.leakedThisWave = 0;
  }

  setDifficulty(key) {
    if (!DIFFICULTIES[key]) return this.difficultyKey;
    this.difficultyKey = key;
    this.difficulty = DIFFICULTIES[key];
    return key;
  }

  get totalWaves() { return this.totalOverride || WAVES.total; }
  get isLastWave() { return this.waveIndex >= this.totalWaves; }

  /** build the spawn queue for a wave from the table plus difficulty scaling */
  buildQueue(waveNumber) {
    const group = WAVES.groups.find((g) => g.wave === waveNumber) || WAVES.groups[WAVES.groups.length - 1];
    const queue = [];
    let at = 0;
    for (const [key, count] of group.units) {
      const scaled = Math.max(1, Math.round(count * this.difficulty.count));
      const def = ENEMIES[key] || ENEMIES.raider;
      const gap = Math.max(0.28, 1.15 - def.speed * 0.08);
      for (let i = 0; i < scaled; i++) {
        queue.push({ key, at });
        at += gap * this.rng.range(0.75, 1.25);
      }
      at += 0.6;
    }
    const boss = bossForWave(waveNumber);
    if (boss) {
      // the boss leads the wave so the player sees it coming
      for (const item of queue) item.at += 3.2;
      queue.push({ key: boss.key, at: 0.4, boss: true });
    }
    return queue.sort((a, b) => a.at - b.at);
  }

  /** put the campaign back at the start of a wave (used when loading a save) */
  resumeAt(waveIndex) {
    this.waveIndex = Math.max(0, Math.min(this.totalWaves, Math.floor(waveIndex) || 0));
    this.queue = [];
    this.leakedThisWave = 0;
    this.state = this.waveIndex >= this.totalWaves ? WAVE_STATE.IDLE : WAVE_STATE.COUNTDOWN;
    this.countdown = WAVES.firstDelay;
    return this.waveIndex;
  }

  startWave() {
    if (this.state === WAVE_STATE.RUNNING) return false;
    if (this.isLastWave) return false;
    this.waveIndex++;
    this.state = WAVE_STATE.RUNNING;
    this.clock = 0;
    this.queue = this.buildQueue(this.waveIndex);
    this.spawnedThisWave = 0;
    this.killedThisWave = 0;
    this.leakedThisWave = 0;
    bus.emit(EVENTS.WAVE_START, { wave: this.waveIndex, total: this.totalWaves, queue: this.queue.length });
    return true;
  }

  /** what the next wave pays, shown in the HUD */
  get nextReward() {
    return Math.round(WAVES.bonus + WAVES.bonusGrowth * this.waveIndex * this.difficulty.reward);
  }

  update(dt) {
    if (this.state === WAVE_STATE.COUNTDOWN) {
      this.countdown -= dt;
      bus.emit(EVENTS.WAVE_COUNTDOWN, { seconds: Math.max(0, this.countdown) });
      if (this.countdown <= 0) this.startWave();
      return;
    }

    if (this.state !== WAVE_STATE.RUNNING) return;

    this.clock += dt;
    while (this.queue.length && this.queue[0].at <= this.clock) {
      const item = this.queue.shift();
      const ramp = 1 + (WAVES.hpRamp || 0) * (this.waveIndex - 1);
      const enemy = this.spawn(item.key, {
        // a boss steps out a few paces past the gate: it is a tall unit and
        // the gate sits in the top corner of the frame
        progress: item.boss ? 0.09 : 0,
        hpScale: this.difficulty.hp * ramp,
        speedScale: this.difficulty.speed * Math.min(1.35, 1 + (WAVES.speedRamp || 0) * (this.waveIndex - 1)),
      });
      if (enemy && enemy.def && enemy.def.boss) {
        this.bossAlive = enemy;
        bus.emit(EVENTS.BOSS_SPAWN, { enemy, wave: this.waveIndex });
      }
      this.spawnedThisWave++;
    }

    if (this.queue.length === 0 && this.enemyCount() === 0) this.completeWave();
  }

  completeWave() {
    this.state = WAVE_STATE.COMPLETE;
    const reward = this.nextReward;
    bus.emit(EVENTS.WAVE_END, { wave: this.waveIndex, reward, leaked: this.leakedThisWave });
    if (this.isLastWave) {
      bus.emit(EVENTS.GAME_WIN, { wave: this.waveIndex });
    } else {
      this.state = WAVE_STATE.COUNTDOWN;
      this.countdown = WAVES.betweenDelay;
    }
  }

  onEnemyKilled() { this.killedThisWave++; }
  onEnemyLeaked() { this.leakedThisWave++; }

  reset() {
    this.waveIndex = 0;
    this.state = WAVE_STATE.IDLE;
    this.countdown = WAVES.firstDelay;
    this.queue = [];
    this.clock = 0;
  }
}

export default WaveDirector;
