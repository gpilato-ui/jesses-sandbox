// Jesse's Hero Forge Modal Controller (uses native HTML <dialog>)
import {
  POWER_LIST, MASK_STYLES, EMBLEM_STYLES, BACK_GEAR,
  COMIC_SWATCHES, randomHeroName
} from './presets.js';
import { renderHeroPreview } from './renderer.js?v=5';

export class HeroForge {
  constructor(dialogEl, onSave) {
    this.dialog = dialogEl;
    this.onSave = onSave;
    this.draft = this._defaultDraft();
    this.previewCanvas = dialogEl.querySelector('#forge-preview');
    this.previewCtx = this.previewCanvas.getContext('2d');
    this.rafId = null;

    this._buildOptions();
    this._bindEvents();
  }

  _defaultDraft() {
    return {
      id: null,
      name: randomHeroName(),
      team: 'hero',
      mask: 'spider',
      emblem: 'bolt',
      backGear: 'cape',
      primaryColor: '#e11d48',
      secondaryColor: '#1d4ed8',
      accentColor: '#facc15',
      scale: 1.0,
      strength: 1.2,
      canFly: false,
      power1: 'web',
      power2: 'hammer',
      custom: true
    };
  }

  _buildOptions() {
    const fillSelect = (id, list, valKey = 'id', labelKey = 'label') => {
      const sel = this.dialog.querySelector(id);
      sel.innerHTML = '';
      for (const item of list) {
        const opt = document.createElement('option');
        opt.value = item[valKey];
        opt.textContent = item.icon ? `${item.icon} ${item[labelKey]}` : item[labelKey];
        sel.appendChild(opt);
      }
    };

    fillSelect('#forge-mask', MASK_STYLES);
    fillSelect('#forge-emblem', EMBLEM_STYLES);
    fillSelect('#forge-back', BACK_GEAR);
    fillSelect('#forge-p1', POWER_LIST, 'id', 'name');
    fillSelect('#forge-p2', POWER_LIST, 'id', 'name');

    // Build quick comic color swatch rows
    for (const field of ['primaryColor', 'secondaryColor', 'accentColor']) {
      const wrap = this.dialog.querySelector(`[data-swatches="${field}"]`);
      wrap.innerHTML = '';
      for (const hex of COMIC_SWATCHES) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch-btn';
        b.style.background = hex;
        b.dataset.color = hex;
        b.setAttribute('aria-label', `Pick color ${hex}`);
        b.addEventListener('click', () => {
          this.draft[field] = hex;
          this._syncUI();
        });
        wrap.appendChild(b);
      }
    }
  }

  _bindEvents() {
    const q = (s) => this.dialog.querySelector(s);

    q('#forge-close').addEventListener('click', () => this.close());
    q('#forge-random-name').addEventListener('click', () => {
      this.draft.name = randomHeroName();
      q('#forge-name').value = this.draft.name;
    });
    q('#forge-name').addEventListener('input', (e) => {
      this.draft.name = e.target.value.toUpperCase().slice(0, 18) || 'SUPER HERO';
    });
    q('#forge-team').addEventListener('change', (e) => { this.draft.team = e.target.value; });
    q('#forge-mask').addEventListener('change', (e) => { this.draft.mask = e.target.value; });
    q('#forge-emblem').addEventListener('change', (e) => { this.draft.emblem = e.target.value; });
    q('#forge-back').addEventListener('change', (e) => {
      this.draft.backGear = e.target.value;
      if (this.draft.backGear === 'jetpack' || this.draft.backGear === 'wings') {
        this.draft.canFly = true;
        q('#forge-fly').checked = true;
      }
    });
    q('#forge-size').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.draft.scale = v;
      this.draft.strength = Number((0.75 + (v - 0.8) * 1.9).toFixed(2));
      q('#forge-size-val').textContent = `${Math.round(v * 100)}%`;
    });
    q('#forge-fly').addEventListener('change', (e) => { this.draft.canFly = e.target.checked; });
    q('#forge-p1').addEventListener('change', (e) => { this.draft.power1 = e.target.value; });
    q('#forge-p2').addEventListener('change', (e) => { this.draft.power2 = e.target.value; });

    for (const [id, field] of [['#forge-c1', 'primaryColor'], ['#forge-c2', 'secondaryColor'], ['#forge-c3', 'accentColor']]) {
      q(id).addEventListener('input', (e) => {
        this.draft[field] = e.target.value;
        this._syncUI();
      });
    }

    q('#forge-randomize').addEventListener('click', () => {
      const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
      this.draft.name = randomHeroName();
      this.draft.mask = pick(MASK_STYLES).id;
      this.draft.emblem = pick(EMBLEM_STYLES).id;
      this.draft.backGear = pick(BACK_GEAR).id;
      this.draft.primaryColor = pick(COMIC_SWATCHES);
      this.draft.secondaryColor = pick(COMIC_SWATCHES);
      this.draft.accentColor = pick(['#38bdf8', '#facc15', '#4ade80', '#ffffff', '#ff2e4c', '#fb923c']);
      this.draft.scale = Number((0.9 + Math.random() * 0.55).toFixed(2));
      this.draft.strength = Number((0.9 + (this.draft.scale - 0.85) * 1.8).toFixed(2));
      this.draft.canFly = Math.random() < 0.55;
      this.draft.power1 = pick(POWER_LIST).id;
      this.draft.power2 = pick(POWER_LIST).id;
      this._syncUI();
    });

    q('#forge-save-spawn').addEventListener('click', () => {
      const saved = {
        ...this.draft,
        id: this.draft.custom && this.draft.id ? this.draft.id : `custom-${Date.now()}`,
        name: (q('#forge-name').value.trim() || randomHeroName()).toUpperCase(),
        custom: true
      };
      this.onSave(saved, true);
      this.close();
    });

    // Light dismiss on backdrop click
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.close();
    });
  }

  _syncUI() {
    const q = (s) => this.dialog.querySelector(s);
    q('#forge-name').value = this.draft.name;
    q('#forge-team').value = this.draft.team;
    q('#forge-mask').value = this.draft.mask;
    q('#forge-emblem').value = this.draft.emblem;
    q('#forge-back').value = this.draft.backGear;
    q('#forge-size').value = String(this.draft.scale);
    q('#forge-size-val').textContent = `${Math.round(this.draft.scale * 100)}%`;
    q('#forge-fly').checked = !!this.draft.canFly;
    q('#forge-p1').value = this.draft.power1;
    q('#forge-p2').value = this.draft.power2;
    q('#forge-c1').value = this.draft.primaryColor;
    q('#forge-c2').value = this.draft.secondaryColor;
    q('#forge-c3').value = this.draft.accentColor;

    for (const field of ['primaryColor', 'secondaryColor', 'accentColor']) {
      const wrap = q(`[data-swatches="${field}"]`);
      for (const btn of wrap.querySelectorAll('.swatch-btn')) {
        btn.classList.toggle('active', btn.dataset.color.toLowerCase() === this.draft[field].toLowerCase());
      }
    }
  }

  open(baseConfig = null) {
    if (baseConfig) {
      this.draft = {
        ...this._defaultDraft(),
        ...baseConfig,
        name: baseConfig.custom ? baseConfig.name : `${baseConfig.name} II`,
        id: baseConfig.custom ? baseConfig.id : null,
        custom: true
      };
    } else {
      this.draft = this._defaultDraft();
    }
    this._syncUI();
    this.dialog.showModal();
    this._startPreviewLoop();
  }

  close() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (this.dialog.open) this.dialog.close();
  }

  _startPreviewLoop() {
    const start = performance.now();
    const tick = (now) => {
      if (!this.dialog.open) return;
      renderHeroPreview(this.previewCtx, this.previewCanvas.width, this.previewCanvas.height, this.draft, (now - start) / 1000);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
