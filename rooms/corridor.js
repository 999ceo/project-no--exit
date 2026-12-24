import * as THREE from 'three';
import { createGrittyTexture, createSignTexture } from '../textures.js';
import { addLocker, addBattery } from './helpers.js';

export function buildCorridor(ctx) {
  const group = new THREE.Group(); const colliders = []; const interactables = []; const lights = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#343938', 42, 6, 2), roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#202223', 45, 2, 12), roughness: 0.85 });
  const doorMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#2d3336', 35, 1, 2), roughness: 0.78 });

  const addBox = (w, h, d, x, y, z, mat, col = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); group.add(m);
    if (col) colliders.push(new THREE.Box3().setFromObject(m));
    return m;
  };

  addBox(5.4, 0.2, 26, 0, -0.1, 0, floorMat, false);
  addBox(5.4, 0.2, 26, 0, 3.4, 0, wallMat, false);
  addBox(0.4, 3.4, 26, -2.7, 1.7, 0, wallMat); addBox(0.4, 3.4, 26, 2.7, 1.7, 0, wallMat);
  addBox(5.4, 3.4, 0.4, 0, 1.7, -13, wallMat); addBox(5.4, 3.4, 0.4, 0, 1.7, 13, wallMat);

  [-9, 0, 9].forEach((z, idx) => {
    const pl = new THREE.PointLight(idx === 1 ? 0x99ccaa : 0xd5e0d5, idx === 1 ? 3.8 : 4.5, 9, 1.6);
    pl.position.set(0, 3.1, z); group.add(pl); lights.push({ light: pl, baseIntensity: idx === 1 ? 3.8 : 4.5 });
  });

  addLocker(group, colliders, interactables, ctx, 2.05, 4.0, -Math.PI / 2);
  addLocker(group, colliders, interactables, ctx, -2.05, -9.0, Math.PI / 2);
  addBattery(group, interactables, ctx, 'cor1', 1.8, 0.12, -1.5);

  const creepySign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), new THREE.MeshBasicMaterial({ map: createSignTexture('病房密码前半段\n0 4 _ _', '#1a1a1a', '#d85555', 46) }));
  creepySign.rotation.y = Math.PI / 2; creepySign.position.set(-2.48, 1.8, 3.0); group.add(creepySign);

  // 隐藏密令涂鸦：刻在走廊西墙上，低对比度、破损边缘，不做成醒目的任务牌。
  const codeCanvas = document.createElement('canvas');
  codeCanvas.width = 1024; codeCanvas.height = 256;
  const codeCtx = codeCanvas.getContext('2d');
  codeCtx.clearRect(0, 0, 1024, 256);
  codeCtx.save(); codeCtx.translate(512, 128); codeCtx.rotate(-0.025);
  codeCtx.font = 'bold 104px sans-serif'; codeCtx.textAlign = 'center'; codeCtx.textBaseline = 'middle';
  codeCtx.shadowColor = 'rgba(150, 18, 18, 0.35)'; codeCtx.shadowBlur = 5;
  codeCtx.fillStyle = 'rgba(142, 48, 43, 0.72)';
  codeCtx.fillText('特朗普高市早苗99', 0, 0);
  codeCtx.shadowBlur = 0;
  // 刮痕穿过字迹，让它更像被人匆忙刻在墙皮上的暗号。
  for (let i = 0; i < 34; i++) {
    const x = Math.random() * 900 + 62;
    const y = Math.random() * 190 + 33;
    codeCtx.strokeStyle = 'rgba(25, 20, 19, 0.38)';
    codeCtx.lineWidth = 1 + Math.random() * 3;
    codeCtx.beginPath(); codeCtx.moveTo(x, y); codeCtx.lineTo(x + (Math.random() - 0.5) * 42, y + (Math.random() - 0.5) * 18); codeCtx.stroke();
  }
  codeCtx.restore();
  const codeTexture = new THREE.CanvasTexture(codeCanvas);
  const wallCode = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 0.66), new THREE.MeshBasicMaterial({ map: codeTexture, transparent: true, opacity: 0.88, depthWrite: false }));
  wallCode.rotation.y = Math.PI / 2; wallCode.position.set(-2.485, 1.18, 7.0); group.add(wallCode);

  const sideNote = addBox(0.35, 0.48, 0.05, 2.46, 1.5, -5.0, new THREE.MeshStandardMaterial({ color: 0xe8dfc8 }), false);
  interactables.push({
    mesh: sideNote, label: '查看 撕碎的记录',
    onInteract: () => ctx.showNote('撕碎的记录', '病房密码的后两位是：1 7\n合起来就是 0417。\n\n提示：去东侧「档案室」能找到「停尸间门卡」。')
  });

  // 东墙：新增第4区域「档案室」
  const archiveDoor = addBox(0.25, 2.4, 1.5, 2.5, 1.2, -1.0, doorMat, false);
  const aSign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.45), new THREE.MeshBasicMaterial({ map: createSignTexture('档案室', '#26221c', '#f2cf83', 48) }));
  aSign.rotation.y = -Math.PI / 2; aSign.position.set(2.46, 2.7, -1.0); group.add(aSign);
  interactables.push({
    mesh: archiveDoor, label: '进入 档案室',
    onInteract: () => { ctx.audio.playDoorOpen(); ctx.enterRoom('archive', { x: -4.2, z: 0 }, -Math.PI / 2); }
  });

  // 西墙：废弃病房
  const wardDoor = addBox(0.25, 2.4, 1.5, -2.5, 1.2, -3.5, doorMat, false);
  const wSign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.45), new THREE.MeshBasicMaterial({ map: createSignTexture('废弃病房', '#1f2622', '#c8e0cc', 48) }));
  wSign.rotation.y = Math.PI / 2; wSign.position.set(-2.46, 2.7, -3.5); group.add(wSign);
  interactables.push({
    mesh: wardDoor, label: '进入 废弃病房',
    onInteract: () => {
      if (ctx.state.flags.wardUnlocked) { ctx.audio.playDoorOpen(); ctx.enterRoom('ward', { x: 4.5, z: 0 }, Math.PI / 2); return; }
      ctx.openKeypad('废弃病房门锁', '0417', () => {
        ctx.state.flags.wardUnlocked = true; ctx.audio.playDoorOpen(); ctx.horror.triggerGlitch(0.22);
        ctx.toast('密码正确，病房门已解锁！'); ctx.saveGame(); ctx.enterRoom('ward', { x: 4.5, z: 0 }, Math.PI / 2);
      });
    }
  });

  // 北端：地下室铁门
  const basementDoor = addBox(1.5, 2.4, 0.25, 0, 1.2, -12.8, new THREE.MeshStandardMaterial({ color: 0x3b2c26, roughness: 0.9 }), false);
  const bSign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.48), new THREE.MeshBasicMaterial({ map: createSignTexture('地下室 / 危险', '#241a16', '#e0b090', 44) }));
  bSign.position.set(0, 2.75, -12.75); group.add(bSign);
  interactables.push({
    mesh: basementDoor, label: '进入 地下室',
    onInteract: () => {
      if (ctx.state.flags.basementUnlocked || ctx.inventory.hasItem('basement_key')) {
        if (!ctx.state.flags.basementUnlocked) { ctx.state.flags.basementUnlocked = true; ctx.inventory.removeItem('basement_key'); }
        ctx.audio.playDoorOpen(); ctx.enterRoom('basement', { x: 0, z: 5.5 }, 0);
      } else { ctx.audio.playLocked(); ctx.toast('需要「地下室钥匙」（在西侧废弃病房）'); }
    }
  });

  // 章节速通实体门：走廊东墙中段，红色门灯与标识区别于剧情门。
  const corridorSpeedFrame = new THREE.MeshStandardMaterial({ color: 0x4b3936, metalness: 0.4, roughness: 0.8 });
  const corridorSpeedDoorMat = new THREE.MeshStandardMaterial({ color: 0x211315, emissive: 0x3b080d, emissiveIntensity: 0.7, roughness: 0.7 });
  addBox(0.22, 2.55, 1.62, 2.48, 1.28, 8.2, corridorSpeedFrame, false);
  const corridorSpeedDoor = addBox(0.16, 2.28, 1.34, 2.34, 1.14, 8.2, corridorSpeedDoorMat, false);
  const corridorSpeedSign = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.58), new THREE.MeshBasicMaterial({ map: createSignTexture('CHAPTER 02\\nSPEEDRUN / 速通', '#190d0e', '#ff7777', 42) }));
  corridorSpeedSign.rotation.y = -Math.PI / 2; corridorSpeedSign.position.set(2.19, 2.55, 8.2); group.add(corridorSpeedSign);
  const corridorSpeedLamp = new THREE.PointLight(0xb51d28, 1.0, 4, 2);
  corridorSpeedLamp.position.set(1.95, 2.35, 8.2); group.add(corridorSpeedLamp); lights.push({ light: corridorSpeedLamp, baseIntensity: 1.0 });
  interactables.push({ mesh: corridorSpeedDoor, label: '进入 第02章速通门', onInteract: () => { ctx.audio.playDoorOpen(); ctx.startChapterSpeedrun(2); } });

  // 南端：返回大厅
  const backDoor = addBox(1.5, 2.4, 0.25, 0, 1.2, 12.8, doorMat, false);
  interactables.push({
    mesh: backDoor, label: '返回 入口大厅',
    onInteract: () => { ctx.audio.playDoorOpen(); ctx.enterRoom('lobby', { x: 0, z: -3.2 }, Math.PI); }
  });

  return {
    name: '第2章 · 无尽走廊',
    objective: '目标：躲避红眼女鬼，探索西侧病房与东侧档案室',
    group, colliders, interactables, lights,
    ghost: { enabled: true, type: 'red', speedPatrol: 1.7, speedChase: 2.85, waypoints: [{ x: 0, z: -10.5 }, { x: 0, z: 6.5 }] }
  };
}
