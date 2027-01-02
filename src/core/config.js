/**
 * core/config.js — every tunable number the game uses, in one place.
 * No imports: this module is the root of the dependency graph.
 */

export const VERSION = '0.2.0-stage2';

/* ------------------------------------------------------------------ *
 * render
 * ------------------------------------------------------------------ */
export const RENDER = {
  dprCap: 2,
  dprCapMobile: 1.5,
  shadowMapSize: 2048,
  fogNear: 70,
  fogFar: 185,
  exposure: 1.05,
  cameraFov: 42,
  cameraPitchDeg: 52,
  cameraYaw: 0.42,
  cameraDist: { wide: 46, square: 44, tall: 42, portrait: 48 },
  cameraZoom: { min: 0.55, max: 2.2, step: 0.08 },
  toneMapping: 'aces',
};

export const QUALITY = {
  low: { shadows: false, shadowMapSize: 1024, dprCap: 1.25, particles: 0.4, decorDensity: 0.5 },
  medium: { shadows: true, shadowMapSize: 1536, dprCap: 1.5, particles: 0.75, decorDensity: 0.8 },
  high: { shadows: true, shadowMapSize: 2048, dprCap: 2, particles: 1, decorDensity: 1 },
};

/* ------------------------------------------------------------------ *
 * world
 * ------------------------------------------------------------------ */
export const WORLD = {
  groundSize: 430,
  groundSegments: 250,
  roadWidth: 3.6,
  roadSamples: 460,
  roadLift: 0.55,
  roadCorridor: 9,
  riverZ: -14,
  riverDepth: 4.2,
  decorRocks: 34,
  towerSlotOffset: 5.4,
  towerScale: 2.2,
};

/* the road the raiders walk, in world units on the ground plane */
export const ROAD_POINTS = [
  [-45, 30], [-30, 24], [-18, 11], [-6, 4], [6, -2],
  [18, -4], [27, 4], [32, 15], [26, 26], [15, 31],
];

/* ------------------------------------------------------------------ *
 * difficulty — kept from the Arabic build so his picker still means
 * the same thing
 * ------------------------------------------------------------------ */
export const DIFFICULTIES = {
  easy: { key: 'easy', label: 'سهل', vibe: 'نسيم النيل · مساحة للتعلّم', gold: 1050, lives: 28, hp: 0.72, count: 0.82, speed: 0.9, reward: 1.0 },
  normal: { key: 'normal', label: 'متوسط', vibe: 'حراسة متوازنة · الخيار الموصى به', gold: 780, lives: 20, hp: 1, count: 1, speed: 1, reward: 1.25 },
  hard: { key: 'hard', label: 'صعب', vibe: 'رفح كثيف · للخبراء', gold: 620, lives: 15, hp: 1.38, count: 1.27, speed: 1.12, reward: 1.72 },
};

/* ------------------------------------------------------------------ *
 * towers — modern hardware defending an ancient place.
 * air: 'ground' | 'air' | 'both'
 * ------------------------------------------------------------------ */
export const TOWERS = [
  { key: 'hmg', name: 'مدفع رشاش', cost: 120, color: '#e8aa45', air: 'both', damage: 9, rate: 0.11, range: 9.5, burst: 3, spread: 0.035, projectile: 'bullet', height: 1.4 },
  { key: 'laser', name: 'ليزر حراري', cost: 175, color: '#64d7d1', air: 'both', damage: 15, rate: 0.42, range: 11.5, projectile: 'beam', height: 2.6, dot: 0 },
  { key: 'mortar', name: 'مدفعية ثقيلة', cost: 260, color: '#c48757', air: 'ground', damage: 83, rate: 2.5, range: 13.5, aoe: 4.6, projectile: 'shell', height: 1.9, arc: true },
  { key: 'mlrs', name: 'راجمة صواريخ', cost: 230, color: '#ed684f', air: 'ground', damage: 68, rate: 2.25, range: 14, aoe: 3.6, projectile: 'rocket', height: 2.2, salvo: 4 },
  { key: 'smoke', name: 'ستارة دخان', cost: 150, color: '#9aa3a8', air: 'ground', damage: 0, rate: 4.0, range: 10, aoe: 6, projectile: 'canister', height: 2.6, effect: 'blind', effectDuration: 6 },
  { key: 'flame', name: 'قاذف لهب', cost: 145, color: '#f08a3c', air: 'ground', damage: 6, rate: 0.08, range: 6.5, projectile: 'flame', height: 1.9, burn: 4.5 },
  { key: 'sniper', name: 'برج قناصة', cost: 205, color: '#db6d9d', air: 'ground', damage: 104, rate: 2.7, range: 19, projectile: 'sniper', height: 3.2 },
  { key: 'aaLight', name: 'مضاد طيران خفيف', cost: 190, color: '#7fb8e8', air: 'air', damage: 26, rate: 0.55, range: 12, projectile: 'bullet', height: 2.4 },
  { key: 'aaHeavy', name: 'بطارية ثقيلة', cost: 285, color: '#f0d06d', air: 'air', damage: 96, rate: 2.1, range: 16, aoe: 3.2, projectile: 'missile', height: 2.9 },
  { key: 'mine', name: 'حقل ألغام', cost: 95, color: '#54c7a4', air: 'ground', damage: 76, rate: 7.2, range: 4.4, aoe: 3.4, projectile: 'none', height: 0.6, trigger: true },
];

export const TOWER_LEVELS = {
  maxLevel: 5,
  costGrowth: 0.72,
  damageGrowth: 0.34,
  rangeGrowth: 0.06,
  rateGrowth: -0.07,
};

/* ------------------------------------------------------------------ *
 * enemies
 * ------------------------------------------------------------------ */
export const ENEMIES = {
  runner: { key: 'runner', name: 'عدّاء الرمال', hp: 67, speed: 4.2, reward: 19, radius: 0.55, air: false, armor: 0, color: '#ef7650' },
  scarab: { key: 'scarab', name: 'جعران الصخر', hp: 156, speed: 2.0, reward: 27, radius: 0.75, air: false, armor: 0.25, color: '#48bfc0' },
  raider: { key: 'raider', name: 'غزاة الوادي', hp: 103, speed: 2.7, reward: 23, radius: 0.62, air: false, armor: 0.1, color: '#daa84c' },
  brute: { key: 'brute', name: 'حارس متمرد', hp: 325, speed: 1.4, reward: 46, radius: 0.95, air: false, armor: 0.35, color: '#9569bd' },
  wraith: { key: 'wraith', name: 'طيف المعبد', hp: 128, speed: 3.3, reward: 34, radius: 0.6, air: false, armor: 0, color: '#70aaec', stealth: true },
  drone: { key: 'drone', name: 'مسيّرة معادية', hp: 90, speed: 5.0, reward: 30, radius: 0.5, air: true, armor: 0, color: '#d99a52' },
  gunship: { key: 'gunship', name: 'مروحية هجومية', hp: 420, speed: 3.6, reward: 70, radius: 0.9, air: true, armor: 0.3, color: '#b07a44' },
};


/* ------------------------------------------------------------------ *
 * bosses — one at the end of every third wave. Each has its own
 * silhouette, its own name and a bar across the top of the screen while
 * it is alive.
 * ------------------------------------------------------------------ */
export const BOSSES = [
  { wave: 3,  key: 'boss_warden',  name: 'سيد الرمال',    title: 'حارس الكثبان',      hp: 2600,  speed: 1.15, reward: 320,  radius: 1.55, armor: 0.2, color: '#c4552f' },
  { wave: 6,  key: 'boss_colossus', name: 'جبار الوادي',   title: 'هدّام الأبراج',     hp: 7200,  speed: 1.05, reward: 620,  radius: 1.7,  armor: 0.3, color: '#8c3f5e' },
  { wave: 9,  key: 'boss_tyrant',  name: 'طاغية المعبد',  title: 'سالب القرابين',     hp: 15000, speed: 1.0,  reward: 980,  radius: 1.85, armor: 0.35, color: '#5c4a8c' },
  { wave: 12, key: 'boss_king',    name: 'ملك الغزاة',    title: 'آخر القوافل',       hp: 26000, speed: 0.95, reward: 1600, radius: 2.0,  armor: 0.4, color: '#8c6a2f' },
];

/* registered as ordinary enemy defs so the manager and the models can find
   them by key; the boss flag is what the director and the HUD look for */
for (const b of BOSSES) {
  ENEMIES[b.key] = { ...b, air: false, boss: true };
}

/** the boss that ends a wave, or null */
export function bossForWave(wave) {
  return BOSSES.find((b) => b.wave === wave) || null;
}

/* ------------------------------------------------------------------ *
 * waves — twelve of them, scaled by difficulty
 * ------------------------------------------------------------------ */
export const WAVES = {
  total: 12,
  firstDelay: 8,
  betweenDelay: 6,
  bonus: 45,
  bonusGrowth: 9,
  hpRamp: 0.16,      // +16% hp per wave on top of difficulty
  speedRamp: 0.03,   // +3% speed per wave, capped in the director
  groups: [
    { wave: 1, units: [['raider', 6], ['runner', 4]] },
    { wave: 2, units: [['raider', 8], ['runner', 6], ['scarab', 2]] },
    { wave: 3, units: [['scarab', 6], ['runner', 8], ['drone', 2]] },
    { wave: 4, units: [['raider', 10], ['brute', 2], ['drone', 3]] },
    { wave: 5, units: [['scarab', 8], ['wraith', 4], ['runner', 10]] },
    { wave: 6, units: [['brute', 4], ['raider', 12], ['drone', 4]] },
    { wave: 7, units: [['gunship', 1], ['scarab', 10], ['wraith', 5]] },
    { wave: 8, units: [['brute', 6], ['drone', 6], ['runner', 14]] },
    { wave: 9, units: [['gunship', 2], ['brute', 5], ['scarab', 12]] },
    { wave: 10, units: [['wraith', 10], ['drone', 8], ['raider', 16]] },
    { wave: 11, units: [['gunship', 3], ['brute', 8], ['scarab', 14]] },
    { wave: 12, units: [['gunship', 4], ['brute', 10], ['wraith', 8], ['drone', 10]] },
  ],
};

/* ------------------------------------------------------------------ *
 * abilities
 * ------------------------------------------------------------------ */
export const ABILITIES = [
  { key: 'airstrike', name: 'قصف جوي', icon: 'missile', color: '#ee805b', cooldown: 31, unlockWave: 1, damage: 240, radius: 7 },
  { key: 'sandstorm', name: 'عاصفة رملية', icon: 'wind', color: '#d5a956', cooldown: 37, unlockWave: 2, slow: 0.45, duration: 8, radius: 12 },
  { key: 'freezeAll', name: 'تجميد شامل', icon: 'frost', color: '#7bd8e7', cooldown: 34, unlockWave: 3, slow: 0.75, duration: 5 },
  { key: 'nuke', name: 'قنبلة نووية', icon: 'sun', color: '#ef6948', cooldown: 52, unlockWave: 5, damage: 620, radius: 16 },
  { key: 'healGate', name: 'شفاء البوابة', icon: 'shield', color: '#7bd8a0', cooldown: 44, unlockWave: 6, lives: 4 },
  { key: 'goldRush', name: 'مضاعفة الذهب', icon: 'coin', color: '#e6c37a', cooldown: 48, unlockWave: 8, multiplier: 2, duration: 12 },
  { key: 'guardian', name: 'حارس عملاق', icon: 'ankh', color: '#c9a15c', cooldown: 60, unlockWave: 9, damage: 130, duration: 10 },
  { key: 'shield', name: 'درع البوابة', icon: 'shield2', color: '#8fb8e8', cooldown: 55, unlockWave: 11, absorb: 6 },
  { key: 'slowTime', name: 'إبطاء الزمن', icon: 'hourglass', color: '#aa84f4', cooldown: 58, unlockWave: 13, factor: 0.5, duration: 7 },
  { key: 'overcharge', name: 'شحن الأبراج', icon: 'bolt', color: '#f0d06d', cooldown: 50, unlockWave: 14, rate: 0.4, duration: 9 },
];

/* ------------------------------------------------------------------ *
 * progression + economy
 * ------------------------------------------------------------------ */
export const ECONOMY = {
  startingGold: 780,
  sellRefund: 0.6,
  interestPerWave: 0.02,
  interestCap: 60,
};

export const UI = {
  dockColumns: 5,
  panelWidth: 330,
  toastMs: 2400,
  damageNumberLife: 0.9,
};

export const STORAGE = {
  key: 'guardians.save.v2',
  settingsKey: 'guardians.settings.v2',
  autosaveWave: true,
};
