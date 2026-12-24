import * as THREE from 'three';
import { createGrittyTexture, createSignTexture, createTileTexture } from '../textures.js';
import { addLocker, addBattery } from './helpers.js';

export function buildWard(ctx) {
  const group = new THREE.Group(); const colliders = []; const interactables = []; const lights = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#3d4340', 40, 3, 2), roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ map: createTileTexture('#2a302d', '#202623', 4, 4), roughness: 0.85 });
  const bedMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#555b58', 35, 1, 1), roughness: 0.8 });

  const addBox = (w, h, d, x, y, z, mat, col = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); group.add(m);
    if (col) colliders.push(new THREE.Box3().setFromObject(m));
    return m;
  };

  addBox(12, 0.2, 10, 0, -0.1, 0, floorMat, false); addBox(12, 0.2, 10, 0, 3.4, 0, wallMat, false);
  addBox(12, 3.4, 0.4, 0, 1.7, -5, wallMat); addBox(12, 3.4, 0.4, 0, 1.7, 5, wallMat);
  addBox(0.4, 3.4, 10, -6, 1.7, 0, wallMat); addBox(0.4, 3.4, 10, 6, 1.7, 0, wallMat);

  const pl = new THREE.PointLight(0xbcd8cc, 4.8, 14, 1.5);
  pl.position.set(-1, 3.1, 0); group.add(pl); lights.push({ light: pl, baseIntensity: 4.8 });

  addBox(2.0, 0.65, 1.1, -2.5, 0.32, -2.4, bedMat);
  addBox(2.0, 0.65, 1.1, -2.5, 0.32, 2.4, bedMat);
  addBox(2.0, 0.65, 1.1, 1.8, 0.32, -2.4, bedMat);

  addLocker(group, colliders, interactables, ctx, -5.2, 0, Math.PI / 2);
  addBattery(group, interactables, ctx, 'ward1', 1.8, 0.72, -2.4);

  const noteSign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.7), new THREE.MeshBasicMaterial({ map: createSignTexture('3号病房\n出口前半: 8 4 _ _', '#222624', '#d88c8c', 42) }));
  noteSign.position.set(0, 1.9, -4.78); group.add(noteSign);

  if (!ctx.inventory.hasItem('basement_key') && !ctx.state.flags.basementUnlocked) {
    const keyMesh = addBox(0.32, 0.08, 0.16, -2.5, 0.7, -2.4, new THREE.MeshStandardMaterial({ color: 0xa66540, metalness: 0.6, roughness: 0.45 }), false);
    interactables.push({
      mesh: keyMesh, label: '拾取 地下室钥匙',
      onInteract: () => {
        ctx.inventory.addItem({ id: 'basement_key', name: '地下室钥匙', desc: '用来打开走廊尽头的「地下室」铁门。' });
        keyMesh.visible = false; ctx.audio.playPickup(); ctx.horror.triggerGlitch(0.2); ctx.toast('已获得：地下室钥匙'); ctx.saveGame();
      }
    });
  }

  if (!ctx.inventory.hasItem('fuse_1') && !ctx.state.flags.powerOn) {
    const f1 = addBox(0.24, 0.12, 0.12, -2.5, 0.72, 2.4, new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e }), false);
    interactables.push({
      mesh: f1, label: '拾取 1号保险丝',
      onInteract: () => {
        ctx.inventory.addItem({ id: 'fuse_1', name: '1号保险丝', desc: '重启地下室总配电闸必需品（共 2 根）。' });
        f1.visible = false; ctx.audio.playPickup(); ctx.toast('已获得：1号保险丝 (1/2)'); ctx.saveGame();
      }
    });
  }

  // 可选档案：病房患者记录
  const patientRecord = addBox(0.42, 0.05, 0.3, 3.8, 0.92, 3.7, new THREE.MeshStandardMaterial({ color: 0xd8cfb8, emissive: 0x211b10, roughness: 0.95 }), false);
  interactables.push({
    mesh: patientRecord, label: '阅读 患者记录',
    onInteract: () => ctx.showNote('患者记录 · 03号', '姓名：林某\n入院原因：反复声称走廊尽头有人呼唤自己的名字。\n\n夜间观察：患者坚称，病房里的脚步声并不是从门外传来的。\n\n值班备注：请勿回应空床传出的敲击声。')
  });

  // 章节速通实体门：病房西墙靠近入口侧，避免遮挡正常走廊出口。
  const wardSpeedFrame = new THREE.MeshStandardMaterial({ color: 0x4b3936, metalness: 0.4, roughness: 0.8 });
  const wardSpeedDoorMat = new THREE.MeshStandardMaterial({ color: 0x211315, emissive: 0x3b080d, emissiveIntensity: 0.7, roughness: 0.7 });
  addBox(0.22, 2.55, 1.62, -5.78, 1.28, 0, wardSpeedFrame, false);
  const wardSpeedDoor = addBox(0.16, 2.28, 1.34, -5.64, 1.14, 0, wardSpeedDoorMat, false);
  const wardSpeedSign = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.58), new THREE.MeshBasicMaterial({ map: createSignTexture('CHAPTER 03\\nSPEEDRUN / 速通', '#190d0e', '#ff7777', 42) }));
  wardSpeedSign.rotation.y = Math.PI / 2; wardSpeedSign.position.set(-5.49, 2.55, 0); group.add(wardSpeedSign);
  const wardSpeedLamp = new THREE.PointLight(0xb51d28, 1.0, 4, 2);
  wardSpeedLamp.position.set(-5.25, 2.35, 0); group.add(wardSpeedLamp); lights.push({ light: wardSpeedLamp, baseIntensity: 1.0 });
  interactables.push({ mesh: wardSpeedDoor, label: '进入 第03章速通门', onInteract: () => { ctx.audio.playDoorOpen(); ctx.startChapterSpeedrun(3); } });

  const exitDoor = addBox(0.25, 2.4, 1.5, 5.82, 1.2, 0, new THREE.MeshStandardMaterial({ color: 0x2d3336 }), false);
  interactables.push({
    mesh: exitDoor, label: '返回 无尽走廊',
    onInteract: () => { ctx.audio.playDoorOpen(); ctx.enterRoom('corridor', { x: -1.1, z: -3.5 }, -Math.PI / 2); }
  });

  return {
    name: '第3章 · 废弃病房',
    objective: '目标：拾取「地下室钥匙」和「1号保险丝」',
    group, colliders, interactables, lights,
    ghost: { enabled: true, type: 'red', speedPatrol: 1.7, speedChase: 2.8, waypoints: [{ x: -3.8, z: -3.8 }, { x: 2.2, z: 3.2 }, { x: -3.8, z: 3.8 }] }
  };
}
