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
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x111014, roughness: 1.0 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xb9b2a8, roughness: 0.92 });
    this.headMat = skinMat;
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.98 });
    const shadowMat = new THREE.MeshStandardMaterial({ color: 0x171317, roughness: 1.0 });
    const makeMesh = (geo, mat, x, y, z, parent = g) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
    };

    // 细长、下摆不规则的黑色长衣轮廓
    const dress = makeMesh(new THREE.CylinderGeometry(0.16, 0.48, 1.72, 12, 3), robeMat, 0, 0.91, 0);
    dress.scale.set(1, 1, 0.72);
    makeMesh(new THREE.SphereGeometry(0.28, 12, 10), shadowMat, 0, 1.62, 0);
    const neck = makeMesh(new THREE.CylinderGeometry(0.075, 0.095, 0.24, 8), skinMat, 0, 1.83, 0.015);
    neck.rotation.x = -0.12;

    // 脸部略长且轻微偏斜，避免玩具式圆球头
    const headPivot = new THREE.Group(); headPivot.position.set(0.015, 2.08, 0.025); g.add(headPivot);
    const head = makeMesh(new THREE.SphereGeometry(0.205, 18, 16), skinMat, 0, 0, 0, headPivot);
    head.scale.set(0.83, 1.18, 0.78); head.rotation.z = -0.055;
    const jaw = makeMesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat, 0, -0.105, 0.035, headPivot);
    jaw.scale.set(0.82, 0.78, 0.78);

    // 深眼窝、偏小的眼白与不完全对称的瞳孔
    const socketMat = new THREE.MeshStandardMaterial({ color: 0x171316, roughness: 1 });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xaaa49b, roughness: 0.45 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050405 });
    const leftSocket = makeMesh(new THREE.SphereGeometry(0.055, 12, 10), socketMat, -0.074, 0.025, 0.151, headPivot);
    leftSocket.scale.set(1.18, 0.78, 0.48);
    const rightSocket = makeMesh(new THREE.SphereGeometry(0.052, 12, 10), socketMat, 0.073, 0.008, 0.15, headPivot);
    rightSocket.scale.set(1.1, 0.72, 0.48);
    makeMesh(new THREE.SphereGeometry(0.026, 12, 10), eyeWhiteMat, -0.073, 0.022, 0.169, headPivot);
    makeMesh(new THREE.SphereGeometry(0.022, 12, 10), eyeWhiteMat, 0.075, 0.007, 0.168, headPivot);
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0x160909 });
    makeMesh(new THREE.SphereGeometry(0.012, 8, 8), this.eyeMat, -0.061, 0.019, 0.19, headPivot);
    makeMesh(new THREE.SphereGeometry(0.010, 8, 8), this.eyeMat, 0.083, 0.004, 0.189, headPivot);

    // 瘦长鼻梁与几乎抿成一条线的嘴
    makeMesh(new THREE.ConeGeometry(0.025, 0.105, 7), skinMat, 0.004, -0.045, 0.177, headPivot).rotation.x = -Math.PI / 2;
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x24191a });
    const mouth = makeMesh(new THREE.TorusGeometry(0.043, 0.006, 5, 16, Math.PI), mouthMat, 0.008, -0.132, 0.169, headPivot);
    mouth.rotation.z = Math.PI;

    // 长发遮住两侧脸颊，分束垂落；少量发丝不对称
    makeMesh(new THREE.SphereGeometry(0.215, 14, 12), hairMat, 0, 0.095, -0.025, headPivot).scale.set(1.02, 0.9, 0.98);
    for (let i = 0; i < 13; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (0.12 + (i % 4) * 0.022);
      const z = -0.015 + (i % 3) * 0.025;
      const length = 0.62 + (i % 5) * 0.12;
      const strand = makeMesh(new THREE.CylinderGeometry(0.012, 0.022, length, 5), hairMat, x, 0.02 - length * 0.36, z, headPivot);
      strand.rotation.z = side * (0.12 + (i % 3) * 0.08);
      strand.rotation.x = (i % 2 ? -1 : 1) * 0.08;
    }
    // 两条过长的前发垂到脸前，遮挡视线
    const fringe = makeMesh(new THREE.CylinderGeometry(0.012, 0.018, 0.48, 5), hairMat, -0.105, -0.19, 0.115, headPivot);
    fringe.rotation.z = -0.12;
    const fringe2 = makeMesh(new THREE.CylinderGeometry(0.01, 0.016, 0.38, 5), hairMat, 0.105, -0.13, 0.12, headPivot);
    fringe2.rotation.z = 0.18;

    // 细长手臂垂在身体两侧，手指轮廓保持低细节以控制移动端开销
    for (const side of [-1, 1]) {
      const arm = makeMesh(new THREE.CylinderGeometry(0.045, 0.025, 0.88, 7), robeMat, side * 0.27, 1.12, 0);
      arm.rotation.z = side * -0.12;
      const hand = makeMesh(new THREE.SphereGeometry(0.055, 8, 7), skinMat, side * 0.32, 0.64, 0.055);
      hand.scale.set(0.7, 1.35, 0.55);
    }

    this.headPivot = headPivot;
    this.body = dress;
    this.aura = new THREE.PointLight(0x8d111b, 1.7, 5.4, 1.8);
    this.aura.position.set(0, 1.55, 0.3); g.add(this.aura);
    return g;
  }

  configure(config) {
    if (!config || !config.enabled || !config.waypoints || config.waypoints.length === 0) {
      this.active = false; this.mesh.visible = false;
      if (this.dangerEl) this.dangerEl.style.opacity = '0';
      return;
    }
    this.active = true; this.waypoints = config.waypoints; this.wpIndex = 0; this.mode = 'patrol';
    this.searchTimer = 0; this.lostTargetTimer = 0; this.lastSeenPosition = null; this.animTime = 0;
    this.speedPatrol = config.speedPatrol || 1.75;
    this.speedChase = config.speedChase || 2.95;
    this.detectMultiplier = config.detectMultiplier || 1;

    // 区分鬼类型外观：shadow=惨绿无脸暗影，red=红眼女鬼
    if (config.type === 'shadow') {
      this.eyeMat.color.setHex(0x66ffcc);
      this.aura.color.setHex(0x229977);
      this.headMat.color.setHex(0x222628);
    } else {
      this.eyeMat.color.setHex(0x120708);
      this.aura.color.setHex(0x8d111b);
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
    let detectRange = (flashlightOn ? 9.5 : 5.4) * (this.detectMultiplier || 1);
    if (isSprinting) detectRange += 3.5;

    if (!isHiding && dist < detectRange) {
      if (this.mode !== 'chase' && this.stingCooldown <= 0) {
        this.horror.triggerGlitch(0.28);
        this.stingCooldown = 5.5;
      }
      this.mode = 'chase';
      this.lastSeenPosition = { x: playerPos.x, z: playerPos.z };
      this.lostTargetTimer = 0;
    } else if (this.mode === 'chase') {
      // 进入柜子或持续拉开距离后，她会追到最后看见你的位置，再搜索一会儿。
      if (isHiding || dist > 12.5) this.lostTargetTimer += dt;
      else {
        this.lostTargetTimer = 0;
        this.lastSeenPosition = { x: playerPos.x, z: playerPos.z };
      }
      if (this.lostTargetTimer >= 2.1) {
        this.mode = 'search';
        this.searchTimer = 4.2;
        this.lostTargetTimer = 0;
      }
    }

    let targetX = this.mesh.position.x;
    let targetZ = this.mesh.position.z;
    let speed = this.speedPatrol;
    if (this.mode === 'chase') {
      targetX = playerPos.x; targetZ = playerPos.z; speed = this.speedChase;
    } else if (this.mode === 'search') {
      const last = this.lastSeenPosition || this.waypoints[this.wpIndex];
      targetX = last.x; targetZ = last.z; speed = this.speedPatrol * 0.82;
      this.searchTimer -= dt;
      if (this.searchTimer <= 0 || Math.hypot(targetX - this.mesh.position.x, targetZ - this.mesh.position.z) < 0.55) {
        this.mode = 'patrol';
        this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
      }
    } else {
      const wp = this.waypoints[this.wpIndex];
      targetX = wp.x; targetZ = wp.z;
      if (Math.hypot(targetX - this.mesh.position.x, targetZ - this.mesh.position.z) < 0.45) {
        this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
      }
    }

    const dirX = targetX - this.mesh.position.x;
    const dirZ = targetZ - this.mesh.position.z;
    const dLen = Math.hypot(dirX, dirZ) || 1;
    this.mesh.position.x += (dirX / dLen) * speed * dt;
    this.mesh.position.z += (dirZ / dLen) * speed * dt;
    this.mesh.rotation.y = Math.atan2(dirX, dirZ);

    this.animTime += dt;
    this.mesh.position.y = Math.sin(this.animTime * 2.1) * 0.035;
    if (this.headPivot) {
      // 头部缓慢偏斜，追逐时轻微前倾；不做夸张摆动。
      const targetTilt = this.mode === 'chase' ? -0.19 : 0.12;
      this.headPivot.rotation.z += (targetTilt - this.headPivot.rotation.z) * Math.min(1, dt * 1.8);
      this.headPivot.rotation.y = Math.sin(this.animTime * 0.7) * 0.045;
    }
    if (this.body) this.body.rotation.z = Math.sin(this.animTime * 1.3) * 0.018;

    const dangerRatio = Math.max(0, Math.min(1, 1 - (dist - 1.2) / 10.5));
    if (this.dangerEl) this.dangerEl.style.opacity = String(dangerRatio * (isHiding ? 0.35 : 1.0));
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
