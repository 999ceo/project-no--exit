import * as THREE from 'three';
import { createGrittyTexture, createSignTexture } from '../textures.js';
import { addLocker, addBattery } from './helpers.js';

export function buildArchive(ctx) {
  const group = new THREE.Group(); const colliders = []; const interactables = []; const lights = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#38312a', 45, 3, 2), roughness: 0.94 });
  const floorMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#211d18', 48, 4, 4), roughness: 0.9 });
  const shelfMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#42362a', 38, 1, 2), roughness: 0.88 });

  const addBox = (w, h, d, x, y, z, mat, col = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); group.add(m);
    if (col) colliders.push(new THREE.Box3().setFromObject(m));
    return m;
  };

  addBox(12, 0.2, 12, 0, -0.1, 0, floorMat, false); addBox(12, 0.2, 12, 0, 3.3, 0, wallMat, false);
  addBox(12, 3.3, 0.4, 0, 1.65, -6, wallMat); addBox(12, 3.3, 0.4, 0, 1.65, 6, wallMat);
  addBox(0.4, 3.3, 12, -6, 1.65, 0, wallMat); addBox(0.4, 3.3, 12, 6, 1.65, 0, wallMat);

  // 档案架形成绕行迷宫
  addBox(0.8, 2.5, 4.2, -1.5, 1.25, -2.0, shelfMat);
  addBox(0.8, 2.5, 4.2, 2.0, 1.25, 1.5, shelfMat);

  const pl = new THREE.PointLight(0xffd28a, 4.4, 13, 1.6);
  pl.position.set(0, 3.0, 0); group.add(pl); lights.push({ light: pl, baseIntensity: 4.4 });

  addLocker(group, colliders, interactables, ctx, 5.2, -4.0, -Math.PI / 2);
  addBattery(group, interactables, ctx, 'arch1', 4.2, 0.12, 4.2);

  // 停尸间门卡
  if (!ctx.inventory.hasItem('morgue_card') && !ctx.state.flags.morgueUnlocked) {
    const card = addBox(0.32, 0.04, 0.22, 4.2, 0.9, -1.5, new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e }), false);
    addBox(1.0, 0.85, 0.7, 4.2, 0.42, -1.5, shelfMat);
    interactables.push({
      mesh: card, label: '拾取 停尸间门卡',
      onInteract: () => {
        ctx.inventory.addItem({ id: 'morgue_card', name: '停尸间门卡', desc: '用于刷开地下室西侧的「停尸间」铁门。' });
        card.visible = false; ctx.audio.playPickup(); ctx.horror.triggerGlitch(0.2); ctx.toast('已获得：停尸间门卡'); ctx.saveGame();
      }
    });
  }

  const clueSign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.65), new THREE.MeshBasicMaterial({ map: createSignTexture('绝密档案\n不要直视暗影', '#1e1914', '#e8c488', 44) }));
  clueSign.position.set(0, 2.0, -5.78); group.add(clueSign);

  const backDoor = addBox(0.25, 2.4, 1.5, -5.82, 1.2, 0, new THREE.MeshStandardMaterial({ color: 0x2d3336 }), false);
  interactables.push({
    mesh: backDoor, label: '返回 无尽走廊',
    onInteract: () => { ctx.audio.playDoorOpen(); ctx.enterRoom('corridor', { x: 1.1, z: -1.0 }, Math.PI / 2); }
  });

  return {
    name: '第4章 · 档案室',
    objective: '目标：躲避无脸暗影，拿到「停尸间门卡」',
    group, colliders, interactables, lights,
    ghost: { enabled: true, type: 'shadow', speedPatrol: 1.9, speedChase: 3.1, waypoints: [{ x: 3.8, z: -4.2 }, { x: 3.8, z: 4.2 }, { x: -3.8, z: 4.2 }] }
  };
}
