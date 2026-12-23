import * as THREE from 'three';
import { createGrittyTexture, createSignTexture, createTileTexture } from '../textures.js';
import { addLocker, addBattery } from './helpers.js';

export function buildMorgue(ctx) {
  const group = new THREE.Group(); const colliders = []; const interactables = []; const lights = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#2e383b', 38, 3, 2), roughness: 0.85 });
  const floorMat = new THREE.MeshStandardMaterial({ map: createTileTexture('#1a2224', '#242e30', 5, 5), roughness: 0.78 });
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x566066, metalness: 0.65, roughness: 0.35 });

  const addBox = (w, h, d, x, y, z, mat, col = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); group.add(m);
    if (col) colliders.push(new THREE.Box3().setFromObject(m));
    return m;
  };

  addBox(12, 0.2, 10, 0, -0.1, 0, floorMat, false); addBox(12, 0.2, 10, 0, 3.2, 0, wallMat, false);
  addBox(12, 3.2, 0.4, 0, 1.6, -5, wallMat); addBox(12, 3.2, 0.4, 0, 1.6, 5, wallMat);
  addBox(0.4, 3.2, 10, -6, 1.6, 0, wallMat); addBox(0.4, 3.2, 10, 6, 1.6, 0, wallMat);

  // 解剖台
  addBox(2.2, 0.85, 1.0, -2.0, 0.42, -2.0, tableMat);
  addBox(2.2, 0.85, 1.0, -2.0, 0.42, 2.0, tableMat);

  const pl = new THREE.PointLight(0x88d4e0, 4.5, 13, 1.6);
  pl.position.set(-1, 2.9, 0); group.add(pl); lights.push({ light: pl, baseIntensity: 4.5 });

  addLocker(group, colliders, interactables, ctx, -5.2, 0, Math.PI / 2);
  addBattery(group, interactables, ctx, 'morg1', 2.0, 0.12, 3.6);

  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.68), new THREE.MeshBasicMaterial({ map: createSignTexture('出口密码后半段\n_ _ 6 2', '#101f22', '#8ce0f0', 44) }));
  sign.position.set(0, 1.9, -4.78); group.add(sign);

  // 出口密钥
  if (!ctx.inventory.hasItem('exit_key')) {
    const key = addBox(0.32, 0.08, 0.16, -2.0, 0.9, -2.0, new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x713f12, metalness: 0.7 }), false);
    interactables.push({
      mesh: key, label: '拾取 出口密钥',
      onInteract: () => {
        ctx.inventory.addItem({ id: 'exit_key', name: '出口密钥', desc: '用来解锁大厅东侧「最后一扇门」的金属钥匙。' });
        key.visible = false; ctx.audio.playPickup(); ctx.horror.triggerGlitch(0.28); ctx.toast('已获得：出口密钥！快逃回大厅！'); ctx.saveGame();
      }
    });
  }

  // 可选档案：停尸间事故报告
  const incidentReport = addBox(0.42, 0.05, 0.3, 3.8, 0.92, -3.4, new THREE.MeshStandardMaterial({ color: 0xd8cfb8, emissive: 0x211b10, roughness: 0.95 }), false);
  interactables.push({
    mesh: incidentReport, label: '阅读 事故报告',
    onInteract: () => ctx.showNote('停尸间事故报告', '事故编号：B2-061\n\n工作人员报告：停尸间的金属抽屉在夜间会自行开启。监控画面中，走廊始终空无一人。\n\n补充记录：出口密码被分成两部分，前半段写在病房，后半段留在停尸间。\n\n签字栏没有姓名，只有一句话：我已经离开这里了。')
  });

  const backDoor = addBox(0.25, 2.4, 1.5, 5.82, 1.2, 0, new THREE.MeshStandardMaterial({ color: 0x263236 }), false);
  interactables.push({
    mesh: backDoor, label: '返回 地下室',
    onInteract: () => { ctx.audio.playDoorOpen(); ctx.enterRoom('basement', { x: -5.2, z: 0 }, -Math.PI / 2); }
  });

  return {
    name: '第6章 · 停尸间',
    objective: '目标：拾取「出口密钥」并记住密码后半段（62）',
    group, colliders, interactables, lights,
    ghost: { enabled: true, type: 'shadow', speedPatrol: 2.05, speedChase: 3.3, waypoints: [{ x: -3.8, z: -3.5 }, { x: 2.5, z: -3.5 }, { x: 2.5, z: 3.5 }, { x: -3.8, z: 3.5 }] }
  };
}
