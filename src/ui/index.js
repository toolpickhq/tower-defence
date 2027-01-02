/**
 * ui/index.js — the Arabic RTL interface: HUD, tower dock, ability rail,
 * toasts and the start/win/lose screens.
 *
 * The UI never reads game internals. It is given a snapshot object and
 * re-renders the parts whose values changed, so a 60 Hz game costs a
 * handful of DOM writes per second.
 */

import { TOWERS, ABILITIES, DIFFICULTIES, UI as UICFG } from '../core/config.js';
import { formatNumber, toArabicDigits } from '../core/math.js';
import { bus, EVENTS } from '../core/events.js';
import { SettingsPanel } from './settings.js';
import { SaveLoadScreen } from './saveload.js';
import { TowerPanel } from './towerpanel.js';

const ICONS = {
  hmg: '<path d="M2 13h9v3H2z"/><path d="M11 12h9v2h-9z"/><path d="M6 16l-2 5M9 16l2 5"/>',
  laser: '<path d="M3 12h7"/><circle cx="5" cy="12" r="3"/><path d="M13 8l7-3M13 12h8M13 16l7 3"/>',
  mortar: '<path d="M4 20l9-11"/><path d="M3 21h8"/><path d="M14 6l4-2 2 4-4 2z"/>',
  mlrs: '<path d="M3 16h13v4H3z"/><path d="M6 14l3-6M10 14l3-6M14 14l3-6"/><circle cx="5" cy="20" r="1.6"/><circle cx="14" cy="20" r="1.6"/>',
  smoke: '<circle cx="7" cy="15" r="3"/><circle cx="12" cy="11" r="3.6"/><circle cx="16" cy="16" r="2.6"/><path d="M8 20h8"/>',
  flame: '<path d="M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3 1-5 1-8z"/>',
  sniper: '<path d="M2 12h18"/><circle cx="8" cy="12" r="4"/><path d="M8 6v2M8 16v2M2 12h2M14 12h2"/>',
  aaLight: '<path d="M12 2l3 7h-6z"/><path d="M12 9v8"/><path d="M6 20h12"/>',
  aaHeavy: '<path d="M4 18a8 8 0 0 1 16 0"/><path d="M12 18V9"/><path d="M9 9h6"/><circle cx="12" cy="18" r="1.6"/>',
  mine: '<circle cx="12" cy="14" r="5"/><path d="M12 9V4M6 11L2 8M18 11l4-3M6 17l-3 4M18 17l3 4"/>',
};

const AB_ICONS = {
  missile: ICONS.mlrs,
  wind: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 14h14a3 3 0 1 1-3 3"/><path d="M3 11h7"/>',
  frost: '<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  shield: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>',
  coin: '<ellipse cx="12" cy="12" rx="7" ry="9"/><path d="M12 7v10"/>',
  ankh: '<path d="M12 3a4 4 0 0 0 0 8 4 4 0 0 0 0-8z"/><path d="M12 11v10M8 15h8"/>',
  shield2: '<path d="M12 3l8 4v5c0 5-4 8-8 10-4-2-8-5-8-10V7z"/><path d="M9 12l2 2 4-4"/>',
  hourglass: '<path d="M7 3h10M7 21h10"/><path d="M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
  bolt: '<path d="M13 2L4 14h6l-1 8 9-12h-6z"/>',
};

function svg(paths, size = 22) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

export class UI {
  constructor(root) {
    this.root = root;
    this.el = {};
    this.last = {};
    this.build();
    bus.on(EVENTS.TOAST, ({ text }) => this.toast(text));
  }

  build() {
    this.root.innerHTML = `
      <header class="hud">
        <div class="stats">
          <span class="stat lives">♥ <b data-ui="lives">0</b></span>
          <span class="stat gold">◆ <b data-ui="gold">0</b></span>
          <span class="stat wave">الموجة <b data-ui="wave">0</b>/<b data-ui="waves">12</b></span>
        </div>
        <div class="brand">حراس الآثار<small>GUARDIANS OF ANTIQUITIES</small></div>
        <div class="actions">
          <button class="btn" data-ui="saves" title="الحفظ والتحميل" aria-label="الحفظ والتحميل">حفظ</button>
          <button class="btn" data-ui="settings" title="الإعدادات" aria-label="الإعدادات">⚙︎</button>
          <button class="btn" data-ui="abToggle">القدرات</button>
          <button class="btn" data-ui="speed">١×</button>
          <button class="btn primary" data-ui="start">ابدأ الموجة</button>
        </div>
      </header>
      <main class="stage">
        <canvas id="game"></canvas>
        <div class="bossbar" data-ui="bossBar" hidden>
          <span class="bname" data-ui="bossName"></span>
          <div class="btrack"><i data-ui="bossFill"></i></div>
        </div>
      </main>
      <footer class="abilities" data-ui="abilities"></footer>
      <footer class="dock" data-ui="dock"></footer>
      <div class="toast" data-ui="toast"></div>
      <div class="screen" data-ui="screen" hidden></div>
      <div class="screen settings" data-ui="settingsPanel" hidden></div>
      <div class="screen settings" data-ui="savesPanel" hidden></div>
      <div data-ui="towerPanelHost" hidden></div>
    `;
    this.el.lives = this.root.querySelector('[data-ui="lives"]');
    this.el.gold = this.root.querySelector('[data-ui="gold"]');
    this.el.wave = this.root.querySelector('[data-ui="wave"]');
    this.el.waves = this.root.querySelector('[data-ui="waves"]');
    this.el.speed = this.root.querySelector('[data-ui="speed"]');
    this.el.abToggle = this.root.querySelector('[data-ui="abToggle"]');
    this.el.start = this.root.querySelector('[data-ui="start"]');
    this.el.dock = this.root.querySelector('[data-ui="dock"]');
    this.el.abilities = this.root.querySelector('[data-ui="abilities"]');
    this.el.toast = this.root.querySelector('[data-ui="toast"]');
    this.el.screen = this.root.querySelector('[data-ui="screen"]');
    this.el.canvas = this.root.querySelector('#game');
    this.el.settingsBtn = this.root.querySelector('[data-ui="settings"]');
    this.el.settingsPanel = this.root.querySelector('[data-ui="settingsPanel"]');
    this.settings = new SettingsPanel(this.el.settingsPanel);
    this.el.savesBtn = this.root.querySelector('[data-ui="saves"]');
    this.el.savesPanel = this.root.querySelector('[data-ui="savesPanel"]');
    this.saves = new SaveLoadScreen(this.el.savesPanel);
    this.el.bossBar = this.root.querySelector('[data-ui="bossBar"]');
    this.el.bossName = this.root.querySelector('[data-ui="bossName"]');
    this.el.bossFill = this.root.querySelector('[data-ui="bossFill"]');
    this.el.towerPanelHost = this.root.querySelector('[data-ui="towerPanelHost"]');
    this.towerPanel = new TowerPanel(this.el.towerPanelHost);

    this.el.dock.innerHTML = TOWERS.map((t) => `
      <button class="tw" data-tower="${t.key}" style="--c:${t.color}">
        <i>${svg(ICONS[t.key] || ICONS.hmg)}</i>
        <span class="nm">${t.name}</span>
        <span class="pr">${toArabicDigits(t.cost)} ◆</span>
      </button>`).join('');
  }

  /** open the settings panel; the caller decides what each change means */
  openSettings(values, handlers) {
    this.settings.open(values, handlers);
  }

  /** the panel for a clicked tower */
  showTower(tower, handlers) {
    this.towerPanel.open(tower, handlers);
  }

  updateTower(tower, gold) {
    this.towerPanel.update(tower, gold);
  }

  hideTower() {
    this.towerPanel.close();
  }

  /** open the save/load screen; the caller owns what a snapshot means */
  openSaves(slots, handlers, canSave = true) {
    this.saves.open({ slots, canSave }, handlers);
  }

  onSaves(fn) {
    this.el.savesBtn.addEventListener('click', fn);
  }

  onSettings(fn) {
    this.el.settingsBtn.addEventListener('click', fn);
  }

  wireAbilityToggle() {
    this.el.abToggle.addEventListener('click', () => {
      this.el.abilities.classList.toggle('open');
      const open = this.el.abilities.classList.contains('open');
      this.el.abToggle.classList.toggle('primary', open);
    });
  }

  onAbility(fn) {
    this.el.abilities.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ability]');
      if (btn && !btn.disabled) fn(btn.dataset.ability);
    });
  }

  renderAbilities(list) {
    this.el.abilities.innerHTML = list.map((a) => `
      <button class="ab${a.unlocked ? '' : ' locked'}" data-ability="${a.key}" style="--c:${a.color}"
        ${a.unlocked ? '' : 'disabled'} title="${a.name}">
        <span class="ic">${svg(AB_ICONS[a.icon] || AB_ICONS.bolt, 18)}</span>
        <span class="nm">${a.name}</span>
        <span class="cd">${a.unlocked ? (a.ready ? 'جاهز' : Math.ceil(a.cooldown).toString()) : `موجة ${toArabicDigits(a.unlockWave)}`}</span>
        <span class="fill" style="height:${Math.round(a.cooldownPct * 100)}%"></span>
      </button>`).join('');
  }

  updateAbilities(list) {
    for (const a of list) {
      const btn = this.el.abilities.querySelector(`[data-ability="${a.key}"]`);
      if (!btn) continue;
      btn.classList.toggle('ready', a.ready);
      btn.disabled = !a.unlocked || !a.ready;
      const cd = btn.querySelector('.cd');
      const txt = !a.unlocked ? `موجة ${toArabicDigits(a.unlockWave)}` : a.ready ? 'جاهز' : String(Math.ceil(a.cooldown));
      if (cd && cd.textContent !== txt) cd.textContent = txt;
      const fill = btn.querySelector('.fill');
      if (fill) fill.style.height = `${Math.round(a.cooldownPct * 100)}%`;
    }
  }

  onTowerPick(fn) {
    this.el.dock.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tower]');
      if (btn) fn(btn.dataset.tower);
    });
  }

  onStartWave(fn) { this.el.start.addEventListener('click', fn); }
  onSpeed(fn) { this.el.speed.addEventListener('click', fn); }

  update(state) {
    if (state.lives !== this.last.lives) {
      this.el.lives.textContent = toArabicDigits(state.lives);
      this.last.lives = state.lives;
    }
    if (state.gold !== this.last.gold) {
      this.el.gold.textContent = formatNumber(state.gold);
      this.last.gold = state.gold;
    }
    if (state.wave !== this.last.wave) {
      this.el.wave.textContent = toArabicDigits(state.wave);
      this.last.wave = state.wave;
    }
    if (state.totalWaves !== this.last.totalWaves) {
      this.el.waves.textContent = toArabicDigits(state.totalWaves);
      this.last.totalWaves = state.totalWaves;
    }
    if (state.speed !== this.last.speed) {
      this.el.speed.textContent = `${toArabicDigits(String(state.speed).replace('.', '٫'))}×`;
      this.last.speed = state.speed;
    }
    if (state.startLabel !== this.last.startLabel) {
      this.el.start.textContent = state.startLabel;
      this.last.startLabel = state.startLabel;
    }
    if (state.selected !== this.last.selected) {
      for (const b of this.el.dock.querySelectorAll('[data-tower]')) {
        b.classList.toggle('active', b.dataset.tower === state.selected);
      }
      this.last.selected = state.selected;
    }
    if (state.affordable) {
      for (const b of this.el.dock.querySelectorAll('[data-tower]')) {
        const def = TOWERS.find((t) => t.key === b.dataset.tower);
        b.disabled = !state.affordable(def);
      }
    }
  }

  toast(text) {
    const el = this.el.toast;
    el.textContent = text;
    el.classList.add('visible');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('visible'), UICFG.toastMs);
  }

  /** the bar across the top of the map while a boss is alive */
  showBoss(enemy) {
    if (!this.el.bossBar) return;
    this.el.bossName.textContent = enemy.def.name || 'زعيم';
    this.el.bossFill.style.width = '100%';
    this.el.bossBar.hidden = false;
    this._bossId = enemy.id;
  }

  updateBoss(enemy) {
    if (!this.el.bossBar || this.el.bossBar.hidden) return;
    const pct = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
    this.el.bossFill.style.width = (pct * 100).toFixed(1) + '%';
    this.el.bossName.textContent = `${enemy.def.name} · ${Math.ceil(pct * 100)}%`;
  }

  hideBoss() {
    if (!this.el.bossBar) return;
    this.el.bossBar.hidden = true;
    this._bossId = null;
  }

  showStart(onPick) {
    const cards = Object.values(DIFFICULTIES).map((d, i) => `
      <button class="diff${i === 1 ? ' selected' : ''}" data-diff="${d.key}">
        <b>${d.label}</b><span>${d.vibe}</span>
        <em>ذهب البداية ${toArabicDigits(d.gold)} · أرواح ${toArabicDigits(d.lives)}</em>
      </button>`).join('');
    this.el.screen.hidden = false;
    this.el.screen.innerHTML = `
      <div class="panel">
        <div class="kicker">حملة الدفاع عن وادي النيل</div>
        <h1>حراس الآثار</h1>
        <div class="english">GUARDIANS OF ANTIQUITIES</div>
        <p class="intro">قوافل الغزاة تقترب من بوابة الكرنك. شيّد أبراج الحراسة، ووازن ذهبك، واصمد أمام اثنتي عشرة موجة.</p>
        <div class="diffs">${cards}</div>
        <button class="go" data-go disabled>اختر الصعوبة للبدء</button>
      </div>`;
    let picked = 'normal';
    const go = this.el.screen.querySelector('[data-go]');
    this.el.screen.querySelectorAll('[data-diff]').forEach((b) => {
      b.addEventListener('click', () => {
        picked = b.dataset.diff;
        this.el.screen.querySelectorAll('[data-diff]').forEach((x) => x.classList.toggle('selected', x === b));
        go.disabled = false;
        go.textContent = 'ابدأ الحملة';
      });
    });
    go.addEventListener('click', () => { this.el.screen.hidden = true; onPick(picked); });
  }

  showEnd(kind, stats) {
    const win = kind === 'win';
    this.el.screen.hidden = false;
    this.el.screen.innerHTML = `
      <div class="panel">
        <div class="kicker">${win ? 'انتهت الحملة' : 'سقطت البوابة'}</div>
        <h1>${win ? 'انتصرت' : 'هزيمة'}</h1>
        <p class="intro">${win
          ? 'صدّيت كل الموجات الاثنتي عشرة. وادي النيل في أمان.'
          : 'اخترقت الغزاة البوابة. جرّب تحصينًا مختلفًا أو صعوبة أسهل.'}</p>
        <div class="endstats">
          <div><b>${toArabicDigits(stats.wave)}</b><span>موجة</span></div>
          <div><b>${toArabicDigits(stats.kills)}</b><span>إسقاط</span></div>
          <div><b>${toArabicDigits(stats.lives)}</b><span>أرواح باقية</span></div>
        </div>
        <button class="go" data-again>العب من جديد</button>
      </div>`;
    this.el.screen.querySelector('[data-again]').addEventListener('click', () => location.reload());
  }

  hideScreen() { this.el.screen.hidden = true; }
}

export default UI;
