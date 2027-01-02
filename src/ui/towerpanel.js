/**
 * ui/towerpanel.js — the panel for the tower you clicked.
 *
 * Shows what the tower does right now (level, damage, range, fire rate),
 * what the next level would cost, and what selling it returns. It reads a
 * plain snapshot object and reports the three intents (upgrade, sell,
 * close) back to the caller, so the economy stays in main.js.
 */

import { TOWER_LEVELS } from '../core/config.js';
import { toArabicDigits } from '../core/math.js';

function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

const pips = (level, max) => Array.from({ length: max }, (_, i) => (i < level ? '●' : '○')).join('');

export class TowerPanel {
  constructor(host) {
    this.host = host;
    this.isOpen = false;
    this.tower = null;
    this.handlers = {};
  }

  open(tower, handlers = {}) {
    this.tower = tower;
    this.handlers = handlers;
    this.host.hidden = false;
    this.isOpen = true;
    this._sig = null;
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.tower = null;
    this.host.hidden = true;
    this.host.innerHTML = '';
    if (this.handlers.onClose) this.handlers.onClose();
  }

  /** refresh numbers without rebuilding the panel (called from the UI tick) */
  update(tower, gold) {
    if (!this.isOpen || !tower) return;
    this.tower = tower;
    this.gold = gold;
    const sig = `${tower.id}:${tower.level}:${(gold || 0) >= tower.upgradeCost}`;
    if (sig === this._sig) return;
    this._sig = sig;
    this.render();
  }

  render() {
    const t = this.tower;
    if (!t) return;
    const d = t.def;
    const maxed = t.level >= TOWER_LEVELS.maxLevel;
    const cost = t.upgradeCost;
    const canAfford = (this.gold || 0) >= cost;
    this.host.innerHTML = '';

    const box = el('div', 'twpanel');
    const head = el('div', 'twhead');
    head.appendChild(el('span', 'twname', d.name));
    const closeBtn = el('button', 'twclose', '✕');
    closeBtn.setAttribute('aria-label', 'إغلاق');
    closeBtn.addEventListener('click', () => this.close());
    head.appendChild(closeBtn);
    box.appendChild(head);

    box.appendChild(el('div', 'twlevel', `${pips(t.level, TOWER_LEVELS.maxLevel)} <span>مستوى ${toArabicDigits(t.level)}</span>`));

    const stats = el('div', 'twstats');
    const rows = [
      ['ضرر', toArabicDigits(Math.round(t.damage))],
      ['مدى', toArabicDigits(Math.round(t.range))],
      ['فاصل النار', `${toArabicDigits(t.fireInterval.toFixed(2).replace('.', '٫'))} ث`],
    ];
    rows.forEach(([k, v]) => {
      const row = el('div', 'twrow');
      row.appendChild(el('span', 'k', k));
      row.appendChild(el('span', 'v', v));
      stats.appendChild(row);
    });
    box.appendChild(stats);

    const up = el('button', `twbtn up${maxed ? ' maxed' : ''}${!maxed && !canAfford ? ' poor' : ''}`,
      maxed ? 'أقصى مستوى' : `ترقية ◆ ${toArabicDigits(cost)}`);
    up.disabled = maxed;
    up.addEventListener('click', () => {
      if (this.handlers.onUpgrade) this.handlers.onUpgrade(this.tower);
    });
    box.appendChild(up);

    const sell = el('button', 'twbtn sell', `بيع ◆ ${toArabicDigits(t.sellValue)}`);
    sell.addEventListener('click', () => {
      if (this.handlers.onSell) this.handlers.onSell(this.tower);
    });
    box.appendChild(sell);

    this.host.appendChild(box);
  }
}

export default TowerPanel;
