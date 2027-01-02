/**
 * save/index.js — settings and campaign progress in localStorage.
 * Everything is versioned and defensive: a corrupt entry resets, never throws.
 */

import { STORAGE } from '../core/config.js';
import { bus, EVENTS } from '../core/events.js';

const DEFAULTS = {
  difficulty: 'normal',
  sound: true,
  volume: 0.35,
  quality: 'high',
  arabicDigits: true,
};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ...fallback };
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed ? { ...fallback, ...parsed } : { ...fallback };
  } catch (err) {
    console.warn('[save] unreadable entry, using defaults', key);
    return { ...fallback };
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn('[save] write failed', err);
    return false;
  }
}

export class SaveStore {
  constructor() {
    this.settings = read(STORAGE.settingsKey, DEFAULTS);
    this.progress = read(STORAGE.key, { bestWave: 0, wins: 0, losses: 0 });
  }

  setSetting(key, value) {
    this.settings[key] = value;
    write(STORAGE.settingsKey, this.settings);
    bus.emit(EVENTS.SAVE_WRITTEN, { key, value });
    return value;
  }

  getSetting(key) {
    return this.settings[key] ?? DEFAULTS[key];
  }

  recordRun({ wave, win }) {
    this.progress.bestWave = Math.max(this.progress.bestWave, wave);
    if (win) this.progress.wins++; else this.progress.losses++;
    write(STORAGE.key, this.progress);
    bus.emit(EVENTS.SAVE_WRITTEN, { progress: this.progress });
    return this.progress;
  }

  clear() {
    try {
      localStorage.removeItem(STORAGE.key);
      localStorage.removeItem(STORAGE.settingsKey);
    } catch (err) { /* ignore */ }
    this.settings = { ...DEFAULTS };
    this.progress = { bestWave: 0, wins: 0, losses: 0 };
  }
}

export default SaveStore;
