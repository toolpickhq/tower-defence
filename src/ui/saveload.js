/**
 * ui/saveload.js — the campaign save/load screen.
 *
 * Same contract as the settings panel: it renders slots and reports the
 * intent (save, load, delete). It never touches the game or storage itself,
 * so the rules for what a snapshot contains stay in one place (main.js).
 */

import { toArabicDigits } from '../core/math.js';

const DIFF_LABEL = { easy: 'سهل', normal: 'عادي', hard: 'صعب' };

function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

function when(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${toArabicDigits(pad(d.getDate()))}/${toArabicDigits(pad(d.getMonth() + 1))} ${toArabicDigits(pad(d.getHours()))}:${toArabicDigits(pad(d.getMinutes()))}`;
}

export class SaveLoadScreen {
  constructor(host) {
    this.host = host;
    this.isOpen = false;
    this.slots = [];
    this.handlers = {};
    this._onKey = (e) => { if (e.key === 'Escape' && this.isOpen) this.close(); };
  }

  open({ slots, canSave = true }, handlers = {}) {
    this.slots = slots || [];
    this.canSave = canSave;
    this.handlers = handlers;
    this.host.hidden = false;
    this.isOpen = true;
    this.render();
    document.addEventListener('keydown', this._onKey);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.host.hidden = true;
    this.host.innerHTML = '';
    document.removeEventListener('keydown', this._onKey);
    if (this.handlers.onClose) this.handlers.onClose();
  }

  render() {
    this.host.innerHTML = '';
    const panel = el('div', 'panel setpanel');
    panel.appendChild(el('div', 'kicker', 'الحفظ والتحميل'));
    panel.appendChild(el('h1', '', 'الحملات'));
    panel.appendChild(el('p', 'intro', 'التحميل يرجّعك لبداية الموجة المحفوظة: نفس الأبراج والذهب والأرواح.'));

    const grid = el('div', 'slots');
    this.slots.forEach((slot) => {
      const card = el('div', `slot${slot.empty ? ' empty' : ''}`);
      card.appendChild(el('h3', '', slot.label));
      if (slot.empty) {
        card.appendChild(el('div', 'meta', 'فاضية'));
      } else {
        const m = slot.meta || {};
        card.appendChild(el('div', 'meta',
          `${DIFF_LABEL[m.difficulty] || 'عادي'} · الموجة القادمة ${toArabicDigits(Math.min(12, (m.wave || 0) + 1))}<br>`
          + `أرواح ${toArabicDigits(m.lives)} · ذهب ${toArabicDigits(m.gold)}<br>`
          + `أبراج ${toArabicDigits(m.towers)} · ${when(m.savedAt)}`));
      }
      const row = el('div', 'row');
      const saveBtn = el('button', 'slotbtn save', slot.id === 'auto' ? 'تحديث' : 'حفظ');
      saveBtn.disabled = !this.canSave || slot.id === 'auto';
      if (slot.id === 'auto') saveBtn.title = 'الخانة التلقائية بتتكتب لوحدها بعد كل موجة';
      saveBtn.addEventListener('click', () => {
        if (this.handlers.onSave) this.handlers.onSave(slot.id);
      });
      const loadBtn = el('button', 'slotbtn load', 'تحميل');
      loadBtn.disabled = slot.empty;
      loadBtn.addEventListener('click', () => {
        if (this.handlers.onLoad) this.handlers.onLoad(slot.id);
      });
      const delBtn = el('button', 'slotbtn del', 'مسح');
      delBtn.disabled = slot.empty;
      delBtn.addEventListener('click', () => {
        if (this.handlers.onDelete) this.handlers.onDelete(slot.id);
      });
      row.appendChild(saveBtn);
      row.appendChild(loadBtn);
      row.appendChild(delBtn);
      card.appendChild(row);
      grid.appendChild(card);
    });
    panel.appendChild(grid);

    const close = el('button', 'go', 'رجوع');
    close.addEventListener('click', () => this.close());
    panel.appendChild(close);
    this.host.appendChild(panel);
  }
}

export default SaveLoadScreen;
