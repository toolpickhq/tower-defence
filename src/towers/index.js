/**
 * towers/index.js — public surface of the tower module.
 */

export { buildTowerModel, TOWER_BUILDERS } from './models.js';
export { Tower } from './turrets.js';
export { pickTarget, canEngage, POLICIES, DEFAULT_POLICY, policyFor } from './targeting.js';
export { Projectile, ProjectileManager } from './projectiles.js';
