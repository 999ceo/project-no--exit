import * as THREE from 'three';

export class GhostAI {
  constructor(scene, audio, horror) {
    this.scene = scene; this.audio = audio; this.horror = horror;
    this.active = false; this.waypoints = []; this.wpIndex = 0;
    this.mode = 'patrol'; this.speedPatrol = 1.7; this.speedChase = 2.95;
    this.heartTimer = 0; this.stingCooldown = 0;
    this.dangerEl = document.getElementById('danger-vignette');
    this.mesh = this._createGhostMesh();
    this.mesh.visible = false;
    this.scene.add(this.mesh);
  }

  _createGhostMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 1.6, 8), new THREE.MeshStandardMaterial({ color: 0x161418, roughness: 0.95 }));
    body.position.y = 0.84; g.add(body);
    this.headMat = new THREE.MeshStandardMaterial({ color: 0xbcb6ad, roughness: 0.8 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), this.headMat);
    head.position.y = 1.82; g.add(head);
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.34), new THREE.MeshStandardMaterial({ color: 0x09080a }));
    hair.position.set(0, 1.78, -0.08); g.add(hair);
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 6), this.eyeMat);
    leftEye.position.set(-0.07, 1.84, 0.17);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 6), this.eyeMat);
    rightEye.position.set(0.07, 1.84, 0.17);
    g.add(leftEye); g.add(rightEye);
    this.aura = new THREE.PointLight(0xaa1111, 2.5, 6.2, 1.6);
    this.aura.position.set(0, 1.65, 0.3); g.add(this.aura);
    return g;
  }

  configure(config) {
    if (!config || !config.enabled || !config.waypoints || config.waypoints.length === 0) {
      this.active = false; this.mesh.visible = false;
      if (this.dangerEl) this.dangerEl.style.opacity = '0';
      return;
    }
    this.active = true; this.waypoints = config.waypoints; this.wpIndex = 0; this.mode = 'patrol';
    this.speedPatrol = config.speedPatrol || 1.75;
    this.speedChase = config.speedChase || 2.95;

    // 区分鬼类型外观：shadow=惨绿无脸暗影，red=红眼女鬼
    if (config.type === 'shadow') {
      this.eyeMat.color.setHex(0x66ffcc);
      this.aura.color.setHex(0x229977);
      this.headMat.color.setHex(0x222628);
    } else {
      this.eyeMat.color.setHex(0xff1e1e);
      this.aura.color.setHex(0xbb1111);
      this.headMat.color.setHex(0xc4bdb3);
    }

    this.mesh.position.set(this.waypoints[0].x, 0, this.waypoints[0].z);
    this.mesh.visible = true;
  }

  update(dt, playerPos, isHiding, flashlightOn, isSprinting, onCatch) {
    if (!this.active) return;
    this.stingCooldown = Math.max(0, this.stingCooldown - dt);
    const dx = playerPos.x - this.mesh.position.x;
    const dz = playerPos.z - this.mesh.position.z;
    const dist = Math.hypot(dx, dz);

    // 奔跑脚步声、开手电筒都会扩大鬼的侦测范围
    let detectRange = flashlightOn ? 9.5 : 5.4;
    if (isSprinting) detectRange += 3.5;

    if (!isHiding && dist < detectRange) {
      if (this.mode !== 'chase' && this.stingCooldown <= 0) {
        this.horror.triggerGlitch(0.28);
        this.stingCooldown = 5.5;
      }
      this.mode = 'chase';
    } else if (isHiding || dist > 13.0) {
      this.mode = 'patrol';
    }

    let targetX = this.mesh.position.x; let targetZ = this.mesh.position.z; let speed = this.speedPatrol;
    if (this.mode === 'chase') {
      targetX = playerPos.x; targetZ = playerPos.z; speed = this.speedChase;
    } else {
      const wp = this.waypoints[this.wpIndex];
      targetX = wp.x; targetZ = wp.z;
      if (Math.hypot(targetX - this.mesh.position.x, targetZ - this.mesh.position.z) < 0.45) {
        this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
      }
    }

    const dirX = targetX - this.mesh.position.x; const dirZ = targetZ - this.mesh.position.z;
    const dLen = Math.hypot(dirX, dirZ) || 1;
    this.mesh.position.x += (dirX / dLen) * speed * dt;
    this.mesh.position.z += (dirZ / dLen) * speed * dt;
    this.mesh.rotation.y = Math.atan2(dirX, dirZ);
    this.mesh.position.y = Math.sin(performance.now() * 0.005) * 0.09;

    const dangerRatio = Math.max(0, Math.min(1, 1 - (dist - 1.2) / 10.5));
    if (this.dangerEl) this.dangerEl.style.opacity = String(dangerRatio * (isHiding ? 0.55 : 1.0));
    if (dangerRatio > 0.15) {
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        this.heartTimer = Math.max(0.28, 1.1 - dangerRatio * 0.8);
        this.audio.playHeartbeat(0.15 + dangerRatio * 0.3);
      }
    }

    if (!isHiding && dist < 1.22) {
      if (this.dangerEl) this.dangerEl.style.opacity = '0';
      if (onCatch) onCatch();
    }
  }
}
