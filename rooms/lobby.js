import * as THREE from 'three';
import { createGrittyTexture, createSignTexture, createTileTexture } from '../textures.js';
import { addBattery } from './helpers.js';

export function buildLobby(ctx) {
  const group = new THREE.Group(); const colliders = []; const interactables = []; const lights = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#3a3b3e', 38, 4, 2), roughness: 0.92 });
  const floorMat = new THREE.MeshStandardMaterial({ map: createTileTexture('#242528', '#303136', 4, 4), roughness: 0.8 });
  const woodMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#403024', 35, 1, 1), roughness: 0.85 });
  const doorMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#2c2420', 30, 1, 2), roughness: 0.78 });

  const addBox = (w, h, d, x, y, z, mat, col = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); group.add(m);
    if (col) colliders.push(new THREE.Box3().setFromObject(m));
    return m;
  };

  addBox(10, 0.2, 10, 0, -0.1, 0, floorMat, false);
  addBox(10, 0.2, 10, 0, 3.6, 0, wallMat, false);
  addBox(10, 3.6, 0.4, 0, 1.8, -5, wallMat); addBox(10, 3.6, 0.4, 0, 1.8, 5, wallMat);
  addBox(0.4, 3.6, 10, -5, 1.8, 0, wallMat); addBox(0.4, 3.6, 10, 5, 1.8, 0, wallMat);

  const pLight = new THREE.PointLight(0xdde6d5, 6.2, 14, 1.5);
  pLight.position.set(0, 3.25, 0); group.add(pLight); lights.push({ light: pLight, baseIntensity: 6.2 });

  addBox(3.2, 1.0, 0.9, 0, 0.5, -1.6, woodMat);
  const chair = addBox(0.65, 0.9, 0.65, ctx.state.flags.chairMoved ? 1.5 : -2.8, 0.45, 1.2, woodMat);

  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.68), new THREE.MeshBasicMaterial({ map: createSignTexture('入口大厅\n无尽走廊 ↑') }));
  sign.position.set(0, 2.75, -4.78); group.add(sign);

  const noteMesh = addBox(0.45, 0.04, 0.35, -0.6, 1.03, -1.6, new THREE.MeshStandardMaterial({ color: 0xe8dec5 }), false);
  interactables.push({
    mesh: noteMesh, label: '查看 逃生指南',
    onInteract: () => {
      ctx.showNote('生存须知（高难模式）', '你只有 3 次机会（♥♥♥）。\n\n完整逃生路线：\n1. 入口大厅 → 无尽走廊 → 废弃病房 → 档案室（取「停尸间门卡」与线索）\n2. 无尽走廊北端 → 地下室（拉总电闸，需2根保险丝）\n3. 地下室西侧 → 停尸间（取「出口密钥」）\n4. 大厅东侧 → 最后一扇门（输入 8462 逃脱）');
      if (!ctx.state.flags.chairMoved) { ctx.state.flags.chairMoved = true; chair.position.set(1.5, 0.45, 1.2); ctx.audio.playDistantThud(-0.7); }
    }
  });

  addBattery(group, interactables, ctx, 'lobby1', 0.9, 1.08, -1.6);

  addBox(1.1, 0.85, 0.7, -3.7, 0.42, -3.2, woodMat);
  if (!ctx.inventory.hasItem('corridor_key') && !ctx.state.flags.corridorUnlocked) {
    const keyMesh = addBox(0.28, 0.06, 0.14, -3.7, 0.89, -3.2, new THREE.MeshStandardMaterial({ color: 0xd4a64a, metalness: 0.7, roughness: 0.3 }), false);
    interactables.push({
      mesh: keyMesh, label: '拾取 黄铜钥匙',
      onInteract: () => {
        ctx.inventory.addItem({ id: 'corridor_key', name: '黄铜钥匙', desc: '用来打开北墙通往「无尽走廊」的木门。' });
        keyMesh.visible = false; ctx.audio.playPickup(); ctx.toast('已获得：黄铜钥匙'); ctx.saveGame();
      }
    });
  }

  const corridorDoor = addBox(1.5, 2.5, 0.25, 0, 1.25, -4.82, doorMat, false);
  interactables.push({
    mesh: corridorDoor, label: '打开 无尽走廊之门',
    onInteract: () => {
      if (ctx.state.flags.corridorUnlocked || ctx.inventory.hasItem('corridor_key')) {
        if (!ctx.state.flags.corridorUnlocked) { ctx.state.flags.corridorUnlocked = true; ctx.inventory.removeItem('corridor_key'); }
        ctx.audio.playDoorOpen(); ctx.enterRoom('corridor', { x: 0, z: 10.2 }, 0);
      } else { ctx.audio.playLocked(); ctx.toast('门锁住了，先在西侧小桌上找「黄铜钥匙」'); }
    }
  });

  // 速通入口只在前三档难度的入口大厅出现；每档难度进入后显示对应标识。
  const speedrunDifficultyLabels = { lost: 'Ⅰ · 迷失难度', uneasy: 'Ⅱ · 不安难度', nightmare: 'Ⅲ · 梦魇难度' };
  const speedrunDifficultyLabel = speedrunDifficultyLabels[ctx.state.difficulty];
  if (speedrunDifficultyLabel) {
    const speedDoorMat = new THREE.MeshStandardMaterial({ color: 0x241719, roughness: 0.72, metalness: 0.25, emissive: 0x310609, emissiveIntensity: 0.55 });
    addBox(0.22, 2.55, 1.62, -4.76, 1.28, 0, new THREE.MeshStandardMaterial({ color: 0x51433b, metalness: 0.45 }), false);
    const lobbySpeedDoor = addBox(0.16, 2.28, 1.34, -4.62, 1.14, 0, speedDoorMat, false);
    const lobbySpeedSign = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.62), new THREE.MeshBasicMaterial({ map: createSignTexture(speedrunDifficultyLabel + '\\n自动速通入口', '#190d0e', '#ff7777', 38) }));
    lobbySpeedSign.rotation.y = Math.PI / 2;
    lobbySpeedSign.position.set(-4.48, 2.55, 0);
    group.add(lobbySpeedSign);
    // 三档自动速通的最终出口密码，写在入口旁墙面，供玩家进入前查看。
    const speedrunCodeSign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.12), new THREE.MeshBasicMaterial({ map: createSignTexture('终点门密码\\nⅠ 迷失：1215\\nⅡ 不安：0317\\nⅢ 梦魇：6669', '#171514', '#e8d6a2', 32) }));
    speedrunCodeSign.rotation.y = Math.PI / 2;
    speedrunCodeSign.position.set(-5.78, 1.72, 1.78);
    group.add(speedrunCodeSign);
    const lobbySpeedLamp = new THREE.PointLight(0xb51d28, 0.9, 4, 2);
    lobbySpeedLamp.position.set(-4.25, 2.35, 0);
    group.add(lobbySpeedLamp);
    lights.push({ light: lobbySpeedLamp, baseIntensity: 0.9 });
    interactables.push({
      mesh: lobbySpeedDoor,
      label: '进入 ' + speedrunDifficultyLabel + ' 自动速通门',
      onInteract: () => { ctx.audio.playDoorOpen(); ctx.startAutoEscape(); }
    });
  }

  const finalEntry = addBox(0.25, 2.6, 1.6, 4.82, 1.3, 0, new THREE.MeshStandardMaterial({ color: 0x2f3538, metalness: 0.5 }), false);
  const fSign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.48), new THREE.MeshBasicMaterial({ map: createSignTexture('EXIT / 出口', '#2a1212', '#ff9999', 46) }));
  fSign.rotation.y = -Math.PI / 2; fSign.position.set(4.78, 2.85, 0); group.add(fSign);
  interactables.push({
    mesh: finalEntry, label: '前往 最后一扇门',
    onInteract: () => { ctx.audio.playDoorOpen(); ctx.enterRoom('finalDoor', { x: 0, z: 4.0 }, 0); }
  });

  return {
    name: '第1章 · 入口大厅',
    objective: ctx.state.flags.powerOn ? '目标：前往东侧「最后一扇门」逃脱' : '目标：在西侧拿黄铜钥匙，打开北墙走廊门',
    group, colliders, interactables, lights, ghost: { enabled: false }
  };
}
