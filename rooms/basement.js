import * as THREE from 'three';
import { createGrittyTexture, createSignTexture } from '../textures.js';
import { addLocker, addBattery } from './helpers.js';

export function buildBasement(ctx) {
  const group = new THREE.Group(); const colliders = []; const interactables = []; const lights = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#2b2928', 50, 4, 2), roughness: 0.96 });
  const floorMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#1e1d1c', 55, 5, 5), roughness: 0.92 });
  const pillarMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#3b3530', 45, 1, 3), roughness: 0.9 });

  const addBox = (w, h, d, x, y, z, mat, col = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); group.add(m);
    if (col) colliders.push(new THREE.Box3().setFromObject(m));
    return m;
  };

  addBox(14, 0.2, 14, 0, -0.1, 0, floorMat, false); addBox(14, 0.2, 14, 0, 3.2, 0, wallMat, false);
  addBox(14, 3.2, 0.4, 0, 1.6, -7, wallMat); addBox(14, 3.2, 0.4, 0, 1.6, 7, wallMat);
  addBox(0.4, 3.2, 14, -7, 1.6, 0, wallMat); addBox(0.4, 3.2, 14, 7, 1.6, 0, wallMat);

  [[-3, -1.8], [3, -1.8], [-3, 2.2], [3, 2.2]].forEach(([x, z]) => addBox(1.1, 3.2, 1.1, x, 1.6, z, pillarMat));

  addLocker(group, colliders, interactables, ctx, 6.2, -3.5, -Math.PI / 2);
  addLocker(group, colliders, interactables, ctx, 6.2, 3.5, -Math.PI / 2);
  addBattery(group, interactables, ctx, 'base1', 4.5, 0.12, 4.0);

  // 2号保险丝
  addBox(1.0, 0.85, 1.0, -5.2, 0.42, -5.2, pillarMat);
  if (!ctx.inventory.hasItem('fuse_2') && !ctx.state.flags.powerOn) {
    const f2 = addBox(0.24, 0.12, 0.12, -5.2, 0.92, -5.2, new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e }), false);
    interactables.push({
      mesh: f2, label: '拾取 2号保险丝',
      onInteract: () => {
        ctx.inventory.addItem({ id: 'fuse_2', name: '2号保险丝', desc: '重启地下室总配电闸必需品（共 2 根）。' });
        f2.visible = false; ctx.audio.playPickup(); ctx.toast('已获得：2号保险丝'); ctx.saveGame();
      }
    });
  }

  // 西墙：新增第6区域「停尸间」
  const morgueDoor = addBox(0.25, 2.4, 1.5, -6.82, 1.2, 0, new THREE.MeshStandardMaterial({ color: 0x263236, metalness: 0.5 }), false);
  const mSign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.48), new THREE.MeshBasicMaterial({ map: createSignTexture('停尸间 / B2', '#122428', '#8be0f0', 44) }));
  mSign.rotation.y = Math.PI / 2; mSign.position.set(-6.75, 2.75, 0); group.add(mSign);
  interactables.push({
    mesh: morgueDoor, label: '进入 停尸间',
    onInteract: () => {
      if (ctx.state.flags.morgueUnlocked || ctx.inventory.hasItem('morgue_card')) {
        if (!ctx.state.flags.morgueUnlocked) { ctx.state.flags.morgueUnlocked = true; ctx.inventory.removeItem('morgue_card'); }
        ctx.audio.playDoorOpen(); ctx.enterRoom('morgue', { x: 4.5, z: 0 }, Math.PI / 2);
      } else { ctx.audio.playLocked(); ctx.toast('需要「停尸间门卡」（在走廊东侧档案室）'); }
    }
  });

  const redLight = new THREE.PointLight(ctx.state.flags.powerOn ? 0x66cc88 : 0xcc4433, 5.2, 15, 1.6);
  redLight.position.set(0, 2.9, -5.2); group.add(redLight); lights.push({ light: redLight, baseIntensity: 5.2 });

  const panelMat = new THREE.MeshStandardMaterial({ color: ctx.state.flags.powerOn ? 0x2c6b3a : 0x4b4e52, metalness: 0.55, roughness: 0.4 });
  const powerBox = addBox(1.2, 1.35, 0.35, 0, 1.5, -6.6, panelMat, false);
  const pSign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: createSignTexture('总配电闸\n需2根保险丝', '#1a1a1a', '#f2cf83', 42) }));
  pSign.position.set(0, 2.5, -6.75); group.add(pSign);

  interactables.push({
    mesh: powerBox, label: ctx.state.flags.powerOn ? '电源已恢复' : '装入保险丝并合闸',
    onInteract: () => {
      if (ctx.state.flags.powerOn) { ctx.toast('电力已恢复，快去西侧停尸间拿「出口密钥」后回大厅逃脱！'); return; }
      const has1 = ctx.inventory.hasItem('fuse_1'); const has2 = ctx.inventory.hasItem('fuse_2');
      if (!has1 || !has2) { ctx.audio.playLocked(); ctx.toast(`缺少保险丝！（1号:${has1 ? '有' : '缺'}，2号:${has2 ? '有' : '缺'}）`); return; }
      ctx.inventory.removeItem('fuse_1'); ctx.inventory.removeItem('fuse_2');
      ctx.state.flags.powerOn = true; panelMat.color.setHex(0x2c6b3a); redLight.color.setHex(0x66cc88);
      ctx.audio.playDoorOpen(); ctx.horror.triggerGlitch(0.32); ctx.toast('总电源已恢复！'); ctx.saveGame();
    }
  });

  // 可选档案：地下室值班日志
  const shiftLog = addBox(0.42, 0.05, 0.3, -5.1, 0.92, 4.8, new THREE.MeshStandardMaterial({ color: 0xd8cfb8, emissive: 0x211b10, roughness: 0.95 }), false);
  interactables.push({
    mesh: shiftLog, label: '阅读 值班日志',
    onInteract: () => ctx.showNote('地下室值班日志', '02:13 —— 总电源再次跳闸。\n02:19 —— 西侧铁门刷卡记录显示：门内有人，门外却没有刷卡记录。\n02:26 —— 两根保险丝已拆下，分别暂存于病房与地下室。\n\n最后一行被反复描粗：如果听见有人在配电箱后面说话，不要回答。')
  });

  const backDoor = addBox(1.5, 2.4, 0.25, 0, 1.2, 6.8, new THREE.MeshStandardMaterial({ color: 0x3b2c26 }), false);
  interactables.push({
    mesh: backDoor, label: '返回 无尽走廊',
    onInteract: () => { ctx.audio.playDoorOpen(); ctx.enterRoom('corridor', { x: 0, z: -10.8 }, Math.PI); }
  });

  return {
    name: '第5章 · 地下室',
    objective: '目标：集齐保险丝合闸，并前往西侧「停尸间」',
    group, colliders, interactables, lights,
    ghost: { enabled: true, type: 'red', speedPatrol: 1.95, speedChase: 3.15, waypoints: [{ x: -4.8, z: -3.5 }, { x: 4.8, z: -3.5 }, { x: 4.8, z: 3.5 }, { x: -4.8, z: 3.5 }] }
  };
}
