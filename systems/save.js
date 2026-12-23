const SAVE_KEY = 'project_no_exit_save_v3';
export class SaveSystem {
  constructor() { this.indicator = document.getElementById('save-indicator'); this.hideTimer = null; }
  save(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      if (this.indicator) {
        this.indicator.classList.add('show'); clearTimeout(this.hideTimer);
        this.hideTimer = setTimeout(() => this.indicator.classList.remove('show'), 1400);
      }
    } catch (e) {}
  }
  load() { try { const r = localStorage.getItem(SAVE_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
  clear() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
  hasSave() { return !!this.load(); }
}
