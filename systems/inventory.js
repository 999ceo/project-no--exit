export class InventorySystem {
  constructor() {
    this.items = [];
    this.btn = document.getElementById('btn-inventory');
    this.panel = document.getElementById('inventory-panel');
    this.listEl = document.getElementById('inventory-list');
    this.descEl = document.getElementById('inventory-desc');
    this._bindUI();
  }
  _bindUI() {
    if (this.btn) {
      const open = (e) => { e.stopPropagation(); e.preventDefault(); this.render(); this.panel.classList.remove('hidden'); };
      this.btn.addEventListener('touchstart', open, { passive: false });
      this.btn.addEventListener('click', open);
    }
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyB' || e.code === 'Tab') { e.preventDefault(); this.render(); this.panel.classList.toggle('hidden'); }
    });
  }
  addItem(item) { if (this.hasItem(item.id)) return false; this.items.push(item); this._updateBadge(); return true; }
  hasItem(id) { return this.items.some((i) => i.id === id); }
  removeItem(id) { this.items = this.items.filter((i) => i.id !== id); this._updateBadge(); }
  loadItems(items) { this.items = Array.isArray(items) ? items : []; this._updateBadge(); }
  _updateBadge() { if (this.btn) this.btn.textContent = `背包 (${this.items.length})`; }
  render() {
    this.listEl.innerHTML = '';
    if (this.items.length === 0) {
      this.listEl.innerHTML = '<span style="color:#777;font-size:13px;">空无一物</span>';
      this.descEl.textContent = '在场景中寻找钥匙、圣物、保险丝与线索。';
      return;
    }
    this.items.forEach((item, idx) => {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'inv-item' + (idx === 0 ? ' selected' : '');
      el.textContent = item.name;
      el.addEventListener('click', () => {
        this.listEl.querySelectorAll('.inv-item').forEach((n) => n.classList.remove('selected'));
        el.classList.add('selected'); this.descEl.textContent = item.desc;
      });
      this.listEl.appendChild(el);
    });
    this.descEl.textContent = this.items[0].desc;
  }
}
