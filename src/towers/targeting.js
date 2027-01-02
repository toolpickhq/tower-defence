/**
 * towers/targeting.js — target selection policies.
 *
 * Kept separate from the tower runtime so the policy can be swapped per
 * tower type (a sniper wants the strongest target, a machine gun wants the
 * one about to escape) without touching firing code.
 */

export const POLICIES = {
  /** closest to the gate: the one about to leak */
  first: (a, b) => b.progress - a.progress,
  /** furthest back on the road */
  last: (a, b) => a.progress - b.progress,
  /** physically nearest to the tower */
  closest: (a, b) => a.distance - b.distance,
  /** highest current hp */
  strongest: (a, b) => b.hp - a.hp,
  /** lowest current hp: finish what is already hurt */
  weakest: (a, b) => a.hp - b.hp,
  /** fastest first: stop the runners */
  fastest: (a, b) => b.speed - a.speed,
};

/** which towers may shoot a target */
export function canEngage(def, enemy) {
  if (!enemy || enemy.dead || enemy.escaped) return false;
  if (enemy.air && def.air === 'ground') return false;
  if (!enemy.air && def.air === 'air') return false;
  if (enemy.blindTimer > 0) return false;   // smoke curtain
  if (enemy.stealth && !enemy.revealed) return false;
  return true;
}

/**
 * pick a target for a tower.
 * @param {object} tower  runtime tower with x, z, range (world units)
 * @param {Array} enemies live enemy list
 * @param {string} policy key of POLICIES
 */
export function pickTarget(tower, enemies, policy = 'first') {
  const cmp = POLICIES[policy] || POLICIES.first;
  const rangeSq = tower.range * tower.range;
  let best = null;
  for (const enemy of enemies) {
    if (!canEngage(tower.def, enemy)) continue;
    const dx = enemy.x - tower.x;
    const dz = enemy.z - tower.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > rangeSq) continue;
    enemy.distance = Math.sqrt(d2);
    if (!best || cmp(enemy, best) < 0) best = enemy;
  }
  return best;
}

/** default policy per tower type — artillery hits the biggest, AA the fastest */
export const DEFAULT_POLICY = {
  hmg: 'first',
  sniper: 'strongest',
  mortar: 'first',
  mlrs: 'first',
  laser: 'first',
  tesla: 'closest',
  flame: 'closest',
  aaLight: 'fastest',
  aaHeavy: 'strongest',
  smoke: 'first',
  mine: 'closest',
};

export function policyFor(def) {
  return DEFAULT_POLICY[def.key] || 'first';
}
