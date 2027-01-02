/**
 * save/slots.js — campaign snapshots.
 *
 * A snapshot is everything needed to put the player back where they were
 * between waves: the difficulty, the wave reached, lives, gold, kills and
 * the towers standing on the map with their levels. It never stores the
 * live objects (no THREE meshes, no enemies mid-road), so loading is a
 * rebuild, not a serialisation of the running scene.
 *
 * Every read is defensive: a corrupt or older payload reads as "empty slot"
 * instead of throwing, because a save file must never break the game.
 */

const KEY = 'td.campaigns.v1';
const VERSION = 1;

export const SLOTS = [
  { id: 'auto', label: 'تلقائي', hint: 'يُكتب بعد كل موجة' },
  { id: 's1', label: 'خانة ١', hint: '' },
  { id: 's2', label: 'خانة ٢', hint: '' },
  { id: 's3', label: 'خانة ٣', hint: '' },
];

function emptyData() {
  return { version: VERSION, slots: {} };
}

/** is this payload a snapshot this build can actually restore? */
export function isValidSnapshot(snap) {
  if (!snap || typeof snap !== 'object') return false;
  if (typeof snap.wave !== 'number' || snap.wave < 0) return false;
  if (typeof snap.lives !== 'number' || typeof snap.gold !== 'number') return false;
  if (!Array.isArray(snap.towers)) return false;
  return snap.towers.every((t) => t && typeof t.key === 'string'
    && Number.isFinite(t.x) && Number.isFinite(t.z));
}

function metaOf(snap) {
  if (!isValidSnapshot(snap)) return null;
  return {
    difficulty: snap.difficulty || 'normal',
    wave: snap.wave,
    lives: snap.lives,
    gold: Math.round(snap.gold),
    towers: snap.towers.length,
    kills: snap.kills || 0,
    savedAt: snap.savedAt || 0,
  };
}

export class SaveSlots {
  constructor(storage) {
    this.storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    this.data = this._read();
  }

  _read() {
    if (!this.storage) return emptyData();
    try {
      const raw = this.storage.getItem(KEY);
      if (!raw) return emptyData();
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== VERSION || typeof parsed.slots !== 'object' || !parsed.slots) {
        return emptyData();
      }
      return parsed;
    } catch (err) {
      console.warn('[slots] unreadable save data, starting empty', err);
      return emptyData();
    }
  }

  _write() {
    if (!this.storage) return false;
    try {
      this.storage.setItem(KEY, JSON.stringify(this.data));
      return true;
    } catch (err) {
      console.warn('[slots] could not write save data', err);
      return false;
    }
  }

  /** slot descriptors for the UI: label, emptiness and a small summary */
  list() {
    return SLOTS.map((slot) => ({
      ...slot,
      empty: !this.data.slots[slot.id],
      meta: metaOf(this.data.slots[slot.id]),
    }));
  }

  /** a deep copy, so callers cannot mutate what is stored */
  get(id) {
    const snap = this.data.slots[id];
    return snap ? JSON.parse(JSON.stringify(snap)) : null;
  }

  save(id, snapshot) {
    if (!SLOTS.some((s) => s.id === id)) return false;
    if (!isValidSnapshot(snapshot)) return false;
    this.data.slots[id] = { ...snapshot, version: VERSION, savedAt: Date.now() };
    return this._write();
  }

  remove(id) {
    if (!(id in this.data.slots)) return false;
    delete this.data.slots[id];
    return this._write();
  }

  clear() {
    this.data = emptyData();
    return this._write();
  }
}

export default SaveSlots;
