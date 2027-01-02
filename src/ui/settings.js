/**
 * ui/settings.js — the settings panel.
 *
 * The panel owns no game state. It renders what it is given, reports every
 * change through `onChange`, and lets the caller decide what that change
 * means for the audio bus, the renderer or storage. That keeps this file
 * free of imports and safe to open at any moment, including mid-wave.
 *
 * Opening it does not pause the game: the caller decides whether to pause,
 * because only the caller knows what "paused" means for its own loop.
 */

const QUALITY_CHOICES = [
  ['high', 'عالية', 'ظلال + دقة كاملة'],
  ['medium', 'متوسطة', 'بدون ظلال ناعمة'],
  ['low', 'منخفضة', 'للأجهزة الضعيفة'],
];

function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

export class SettingsPanel {
  /**
   * @param {HTMLElement} host  an empty element the panel may fill
   */
  constructor(host) {
    this.host = host;
    this.values = { sound: true, volume: 0.35, quality: 'high' };
    this.handlers = {};
    this.isOpen = false;
    this._onKey = (e) => { if (e.key === 'Escape' && this.isOpen) this.close(); };
  }

  open(values, handlers = {}) {
    this.values = { ...this.values, ...values };
    this.handlers = handlers;
    this.host.hidden = false;
    this.isOpen = true;
    this.render();
    document.addEventListener('keydown', this._onKey);
    const first = this.host.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.host.hidden = true;
    this.host.innerHTML = '';
    document.removeEventListener('keydown', this._onKey);
    if (this.handlers.onClose) this.handlers.onClose();
  }

  _change(key, value) {
    this.values[key] = value;
    if (this.handlers.onChange) this.handlers.onChange(key, value);
    this.render();
  }

  render() {
    const v = this.values;
    this.host.innerHTML = '';
    const panel = el('div', 'panel setpanel');
    panel.appendChild(el('div', 'kicker', 'إعدادات اللعبة'));
    panel.appendChild(el('h1', '', 'الإعدادات'));

    /* sound on/off */
    const soundRow = el('div', 'setrow');
    soundRow.appendChild(el('div', '', `<div class="setlabel">الصوت</div>
      <div class="sethint">${v.sound ? 'مؤثرات المدفعية والانفجارات' : 'صامت'}</div>`));
    const soundToggle = el('button', `tog${v.sound ? ' on' : ''}`, '<i></i>');
    soundToggle.setAttribute('aria-label', 'تشغيل الصوت');
    soundToggle.setAttribute('aria-pressed', String(!!v.sound));
    soundToggle.addEventListener('click', () => this._change('sound', !this.values.sound));
    soundRow.appendChild(soundToggle);
    panel.appendChild(soundRow);

    /* volume */
    const volRow = el('div', 'setrow');
    volRow.appendChild(el('div', '', `<div class="setlabel">مستوى الصوت</div>
      <div class="sethint">${Math.round((v.volume || 0) * 100)}٪</div>`));
    const range = document.createElement('input');
    range.type = 'range';
    range.className = 'range';
    range.min = '0';
    range.max = '100';
    range.step = '5';
    range.value = String(Math.round((v.volume || 0) * 100));
    range.disabled = !v.sound;
    range.addEventListener('input', () => {
      this.values.volume = Number(range.value) / 100;
      if (this.handlers.onChange) this.handlers.onChange('volume', this.values.volume);
      const hint = volRow.querySelector('.sethint');
      if (hint) hint.textContent = `${Math.round(this.values.volume * 100)}٪`;
    });
    range.addEventListener('change', () => this.render());
    volRow.appendChild(range);
    panel.appendChild(volRow);

    /* render quality */
    const qRow = el('div', 'setrow');
    qRow.appendChild(el('div', '', '<div class="setlabel">جودة الرسوم</div><div class="sethint">تحتاج إعادة تحميل لبعض الإعدادات</div>'));
    const seg = el('div', 'seg');
    QUALITY_CHOICES.forEach(([key, label, hint]) => {
      const b = el('button', v.quality === key ? 'sel' : '', label);
      b.title = hint;
      b.addEventListener('click', () => this._change('quality', key));
      seg.appendChild(b);
    });
    qRow.appendChild(seg);
    panel.appendChild(qRow);

    /* progress */
    const pRow = el('div', 'setrow');
    pRow.appendChild(el('div', '', '<div class="setlabel">التقدم</div><div class="sethint">أفضل موجة وإحصاءات الحملة</div>'));
    const reset = el('button', 'segbtn danger', 'تصفير');
    let armed = false;
    reset.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        reset.textContent = 'متأكد؟';
        reset.classList.add('armed');
        setTimeout(() => { if (armed && reset.isConnected) { armed = false; reset.textContent = 'تصفير'; reset.classList.remove('armed'); } }, 4000);
        return;
      }
      armed = false;
      if (this.handlers.onResetProgress) this.handlers.onResetProgress();
      this.render();
    });
    pRow.appendChild(reset);
    panel.appendChild(pRow);

    const close = el('button', 'go', 'رجوع');
    close.addEventListener('click', () => this.close());
    panel.appendChild(close);

    this.host.appendChild(panel);
  }
}

export default SettingsPanel;
