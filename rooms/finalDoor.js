import * as THREE from 'three';
import { createGrittyTexture, createSignTexture } from '../textures.js';

export function buildFinalDoor(ctx) {
  const group = new THREE.Group(); const colliders = []; const interactables = []; const lights = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#2e2f33', 32, 3, 2), roughness: 0.88 });
  const floorMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#202024', 35, 3, 3), roughness: 0.82 });

  const addBox = (w, h, d, x, y, z, mat, col = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); group.add(m);
    if (col) colliders.push(new THREE.Box3().setFromObject(m));
    return m;
  };

  addBox(8, 0.2, 10, 0, -0.1, 0, floorMat, false); addBox(8, 0.2, 10, 0, 3.8, 0, wallMat, false);
  addBox(8, 3.8, 0.4, 0, 1.9, -5, wallMat); addBox(8, 3.8, 0.4, 0, 1.9, 5, wallMat);
  addBox(0.4, 3.8, 10, -4, 1.9, 0, wallMat); addBox(0.4, 3.8, 10, 4, 1.9, 0, wallMat);

  const isOn = ctx.state.flags.powerOn;
  const autoEscapeCodes = { lost: '1215', uneasy: '0317', nightmare: '6669' };
  const finalCode = ctx.state.mode === 'auto-escape' ? (autoEscapeCodes[ctx.state.difficulty] || '8462') : '8462';
  const pl = new THREE.PointLight(isOn ? 0xeef6ff : 0xaa3333, isOn ? 8.5 : 3.5, 14, 1.5);
  pl.position.set(0, 3.1, -3.5); group.add(pl); lights.push({ light: pl, baseIntensity: isOn ? 8.5 : 3.5 });

  const doorMesh = addBox(2.0, 2.8, 0.3, 0, 1.4, -4.75, new THREE.MeshStandardMaterial({ color: isOn ? 0x6f7b82 : 0x2a2c30, metalness: 0.65, roughness: 0.35 }), false);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.68), new THREE.MeshBasicMaterial({ map: createSignTexture(isOn ? 'EXIT · 已通电' : 'EXIT · 断电', isOn ? '#173022' : '#301414', '#ffffff', 46) }));
  sign.position.set(0, 3.15, -4.72); group.add(sign);

  interactables.push({
    mesh: doorMesh, label: '开启 最后一扇门',
    onInteract: () => {
      if (!ctx.state.flags.powerOn) { ctx.audio.playLocked(); ctx.toast('断电中！需集齐2根保险丝去「地下室」合闸'); return; }
      if (!ctx.inventory.hasItem('exit_key')) { ctx.audio.playLocked(); ctx.toast('还缺少「出口密钥」（在地下室西侧停尸间）'); return; }
      ctx.openKeypad('最终出口密码', finalCode, () => { ctx.audio.playDoorOpen(); ctx.triggerEnding(); });
    }
  });

  const backDoor = addBox(1.5, 2.4, 0.25, 0, 1.2, 4.8, new THREE.MeshStandardMaterial({ color: 0x333338 }), false);
  interactables.push({
    mesh: backDoor, label: '返回 入口大厅',
    onInteract: () => { ctx.audio.playDoorOpen(); ctx.enterRoom('lobby', { x: 3.4, z: 0 }, Math.PI / 2); }
  });

  return {
    name: '第7章 · 最后一扇门',
    objective: isOn ? (ctx.state.mode === 'auto-escape' ? '目标：打开最后一扇门，输入入口墙面记录的对应密码完成速通' : '目标：用出口密钥 + 密码 8462 逃脱') : '目标：恢复总电源并取得停尸间的出口密钥',
    group, colliders, interactables, lights, ghost: { enabled: false }
  };
}
