import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class InteractSystem {
  constructor(camera) {
    this.camera = camera; this.raycaster = new THREE.Raycaster();
    this.raycaster.far = CONFIG.interactDistance; this.currentTarget = null; this.enabled = false;
    this.crosshair = document.getElementById('crosshair');
    this.btn = document.getElementById('interact-btn');
    const trigger = (e) => { e.stopPropagation(); e.preventDefault(); if (this.enabled && this.currentTarget) this.currentTarget.onInteract(); };
    if (this.btn) {
      this.btn.addEventListener('touchstart', trigger, { passive: false });
      this.btn.addEventListener('click', trigger);
    }
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyE' && this.enabled && this.currentTarget) this.currentTarget.onInteract(); });
  }
  update(interactables) {
    if (!this.enabled || !interactables || interactables.length === 0) { this._clear(); return; }
    const meshes = interactables.map((i) => i.mesh).filter((m) => m && m.visible);
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      const found = interactables.find((i) => i.mesh === hits[0].object);
      if (found) {
        this.currentTarget = found; this.crosshair.classList.add('highlight');
        this.btn.textContent = found.label; this.btn.classList.add('visible'); return;
      }
    }
    this._clear();
  }
  _clear() {
    this.currentTarget = null; this.crosshair.classList.remove('highlight'); this.btn.classList.remove('visible');
  }
}
