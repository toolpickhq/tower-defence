/**
 * core/index.js — the public face of the core module.
 * Everything else imports from here so internals can move freely.
 */

export * from './config.js';
export * from './math.js';
export { bus, EventBus, EVENTS } from './events.js';
export { Loop, SPEEDS } from './loop.js';
export { Engine, BOUNDS } from './engine.js';
