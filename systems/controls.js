import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class PlayerControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.camera.rotation.order = 'YXZ';
    this.yaw = 0; this.pitch = 0;
    this.enabled = false;
    this.lockedPosition = false;
    this.keys = {};
    this.joyVector = { x: 0, y: 0 };
    this.joyTouchId = null; this.joyOrigin = { x: 0, y: 0 };
    this.lookTouchId = null; this.lastLookPos = { x: 0, y: 0 };
    this.menuTouchId = null; this.menuLastTouchPos = { x: 0, y: 0 };
    this.isMouseDragging = false; this.isMenuMouseDragging = false; this.lastMousePos = { x: 0, y: 0 };
    this.stamina = 100; this.sprintBtnHeld = false; this.isSprinting = false;
    this.bobTimer = 0; this.stepAccum = 0; this.isMoving = false; this.onStep = null;

    this.joyBase = document.getElementById('joystick-base');
    this.joyKnob = document.getElementById('joystick-knob');
    this.staminaFill = document.getElementById('stamina-fill');
    this.sprintBtn = document.getElementById('btn-sprint');
    this._bindEvents();
  }

  setLook(yaw, pitch = 0) {
    this.yaw = yaw; this.pitch = pitch;
    this.camera.rotation.y = yaw; this.camera.rotation.x = pitch;
  }

  resetInput() {
    this.keys = {}; this.joyVector = { x: 0, y: 0 };
    this.joyTouchId = null; this.lookTouchId = null; this.menuTouchId = null; this.isMouseDragging = false; this.isMenuMouseDragging = false;
    this.sprintBtnHeld = false;
    if (this.sprintBtn) this.sprintBtn.classList.remove('active');
    this.joyBase.classList.remove('visible');
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => { this.keys[e.code] = true; });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });

    if (this.sprintBtn) {
      const toggleSprint = (e) => {
        e.stopPropagation(); e.preventDefault();
        this.sprintBtnHeld = !this.sprintBtnHeld;
        this.sprintBtn.classList.toggle('active', this.sprintBtnHeld);
      };
      // Use click only: mobile browsers synthesize a click after touchstart.
      // Binding both events toggles sprint on and immediately off on iOS/Android.
      this.sprintBtn.addEventListener('click', toggleSprint);
    }

    window.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const target = e.target;
      if (target && target.closest && target.closest('button, select, input, a')) return;
      if (this.enabled) this.isMouseDragging = true;
      else if (this._isStartMenuVisible()) this.isMenuMouseDragging = true;
      else return;
      this.lastMousePos = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mousemove', (e) => {
      if ((!this.enabled || !this.isMouseDragging) && !(!this.enabled && this.isMenuMouseDragging)) return;
      const dx = e.clientX - this.lastMousePos.x; const dy = e.clientY - this.lastMousePos.y;
      this.lastMousePos = { x: e.clientX, y: e.clientY };
      this._rotateCamera(dx * CONFIG.controls.mouseLookSensitivity, dy * CONFIG.controls.mouseLookSensitivity);
    });
    window.addEventListener('mouseup', () => { this.isMouseDragging = false; this.isMenuMouseDragging = false; });

    // Listen at window level so overlays such as the chapter-door interaction prompt
    // cannot steal a right-side look gesture before it reaches the renderer canvas.
    window.addEventListener('touchstart', (e) => this._onTouchStart(e), { passive: false });
    window.addEventListener('touchmove', (e) => this._onTouchMove(e), { passive: false });
    window.addEventListener('touchend', (e) => this._onTouchEnd(e), { passive: false });
    window.addEventListener('touchcancel', (e) => this._onTouchEnd(e), { passive: false });
  }

  _isStartMenuVisible() {
    const menu = document.getElementById('start-screen');
    return !!menu && !menu.classList.contains('hidden');
  }

  _onTouchStart(e) {
    const target = e.target;
    if (!this.enabled) {
      // Menu preview uses look-only input. Buttons/selects are never captured,
      // so taps continue to produce their normal click events.
      if (!this._isStartMenuVisible() || (target && target.closest && target.closest('button, select, input, a'))) return;
      const touch = e.changedTouches[0];
      if (touch && this.menuTouchId === null) {
        this.menuTouchId = touch.identifier;
        this.menuLastTouchPos = { x: touch.clientX, y: touch.clientY };
      }
      return;
    }
    // Real buttons must receive normal taps. Empty space in the right-side HUD
    // panel remains available for camera dragging.
    if (target && target.closest && target.closest('button, select, input, a')) return;
    const startedOnInteract = !!(target && target.closest && target.closest('#interact-btn'));
    if (!startedOnInteract) e.preventDefault();
    const halfWidth = window.innerWidth * 0.5;
    for (const touch of e.changedTouches) {
      if (touch.clientX < halfWidth && this.joyTouchId === null) {
        this.joyTouchId = touch.identifier;
        this.joyOrigin = { x: touch.clientX, y: touch.clientY };
        this.joyBase.style.left = `${touch.clientX}px`; this.joyBase.style.top = `${touch.clientY}px`;
        this.joyKnob.style.transform = 'translate(-50%, -50%)';
        this.joyBase.classList.add('visible');
      } else if (touch.clientX >= halfWidth && this.lookTouchId === null) {
        this.lookTouchId = touch.identifier;
        this.lastLookPos = { x: touch.clientX, y: touch.clientY };
      }
    }
  }

  _onTouchMove(e) {
    if (!this.enabled) {
      if (!this._isStartMenuVisible() || this.menuTouchId === null) return;
      for (const touch of e.changedTouches) {
        if (touch.identifier !== this.menuTouchId) continue;
        const dx = touch.clientX - this.menuLastTouchPos.x;
        const dy = touch.clientY - this.menuLastTouchPos.y;
        this.menuLastTouchPos = { x: touch.clientX, y: touch.clientY };
        if (Math.abs(dx) + Math.abs(dy) > 0) {
          e.preventDefault();
          this._rotateCamera(dx * CONFIG.controls.touchLookSensitivity * 2.2, dy * CONFIG.controls.touchLookSensitivity * 2.2);
        }
      }
      return;
    }
    // Only cancel the browser gesture when this control system owns the touch.
    // Untracked touches (menu buttons, HUD buttons, selectors) must keep their
    // native click/tap behavior, otherwise iOS may swallow the resulting click.
    const ownsTouch = Array.from(e.changedTouches).some((touch) =>
      touch.identifier === this.joyTouchId || touch.identifier === this.lookTouchId
    );
    if (!ownsTouch) return;
    e.preventDefault();
    const maxR = CONFIG.controls.joystickMaxRadius;
    for (const touch of e.changedTouches) {
      if (touch.identifier === this.joyTouchId) {
        let dx = touch.clientX - this.joyOrigin.x; let dy = touch.clientY - this.joyOrigin.y;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
        this.joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        this.joyVector.x = dx / maxR; this.joyVector.y = dy / maxR;
      } else if (touch.identifier === this.lookTouchId) {
        const dx = touch.clientX - this.lastLookPos.x; const dy = touch.clientY - this.lastLookPos.y;
        this.lastLookPos = { x: touch.clientX, y: touch.clientY };
        this._rotateCamera(dx * CONFIG.controls.touchLookSensitivity, dy * CONFIG.controls.touchLookSensitivity);
      }
    }
  }

  _onTouchEnd(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier === this.menuTouchId) this.menuTouchId = null;
      if (touch.identifier === this.joyTouchId) {
        this.joyTouchId = null; this.joyVector.x = 0; this.joyVector.y = 0;
        this.joyBase.classList.remove('visible');
      } else if (touch.identifier === this.lookTouchId) {
        this.lookTouchId = null;
      }
    }
  }

  _rotateCamera(deltaYaw, deltaPitch) {
    this.yaw -= deltaYaw; this.pitch -= deltaPitch;
    const maxPitch = Math.PI / 2.2;
    this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
    this.camera.rotation.y = this.yaw; this.camera.rotation.x = this.pitch;
  }

  update(dt, colliders = []) {
    if (!this.enabled) return;
    if (this.lockedPosition) {
      this.isMoving = false; this.isSprinting = false;
      this.stamina = Math.min(100, this.stamina + dt * 22);
      if (this.staminaFill) this.staminaFill.style.width = `${this.stamina}%`;
      return;
    }

    let forwardInput = -this.joyVector.y; let rightInput = this.joyVector.x;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) forwardInput += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) forwardInput -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) rightInput += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) rightInput -= 1;
    const len = Math.hypot(forwardInput, rightInput);
    if (len > 1) { forwardInput /= len; rightInput /= len; }

    this.isMoving = len > 0.08;
    const wantsSprint = this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.sprintBtnHeld;
    this.isSprinting = this.isMoving && wantsSprint && this.stamina > 3;

    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 27);
      if (this.stamina <= 0 && this.sprintBtnHeld) {
        this.sprintBtnHeld = false;
        if (this.sprintBtn) this.sprintBtn.classList.remove('active');
      }
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 15);
    }
    if (this.staminaFill) this.staminaFill.style.width = `${this.stamina}%`;

    if (this.isMoving) {
      const speed = this.isSprinting ? CONFIG.player.sprintSpeed : CONFIG.player.moveSpeed;
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const moveStep = speed * dt;
      const nextX = this.camera.position.x + (forward.x * forwardInput + right.x * rightInput) * moveStep;
      if (!this._checkCollision(nextX, this.camera.position.z, colliders)) this.camera.position.x = nextX;
      const nextZ = this.camera.position.z + (forward.z * forwardInput + right.z * rightInput) * moveStep;
      if (!this._checkCollision(this.camera.position.x, nextZ, colliders)) this.camera.position.z = nextZ;

      this.bobTimer += dt * CONFIG.player.bobSpeed * (this.isSprinting ? 1.45 : 1.0);
      this.camera.position.y = CONFIG.player.eyeHeight + Math.sin(this.bobTimer) * CONFIG.player.bobAmount;
      this.stepAccum += dt * (this.isSprinting ? 1.65 : 1.0);
      if (this.stepAccum > 0.52) { this.stepAccum = 0; if (this.onStep) this.onStep(this.isSprinting); }
    } else {
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, CONFIG.player.eyeHeight, Math.min(1, dt * 8));
    }
  }

  _checkCollision(x, z, colliders) {
    const r = CONFIG.player.radius;
    const playerBox = new THREE.Box3(new THREE.Vector3(x - r, 0.2, z - r), new THREE.Vector3(x + r, 1.8, z + r));
    for (const box of colliders) { if (box && playerBox.intersectsBox(box)) return true; }
    return false;
  }
}
