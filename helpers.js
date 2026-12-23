import * as THREE from 'three';

export function addLocker(group, colliders, interactables, ctx, x, z, rotY = 0) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x2f3b3e, metalness: 0.45, roughness: 0.65 });
  const locker = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.35, 0.78), mat);
  locker.position.set(x, 1.175, z); locker.rotation.y = rotY;
  group.add(locker); colliders.push(new THREE.Box3().setFromObject(locker));
  interactables.push({ mesh: locker, label: '躲进 / 离开 铁皮柜', onInteract: () => ctx.toggleHide(locker.position, rotY) });
}

export function addBattery(group, interactables, ctx, id, x, y, z) {
  if (ctx.state.flags['bat_' + id]) return;
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 8), new THREE.MeshStandardMaterial({ color: 0x2ea043, emissive: 0x0b3a16 }));
  bat.position.set(x, y, z); bat.rotation.z = Math.PI / 2; group.add(bat);
  interactables.push({
    mesh: bat, label: '拾取 电池 (+45%)',
    onInteract: () => {
      ctx.state.flags['bat_' + id] = true; bat.visible = false;
      ctx.flashlight.addBattery(45); ctx.audio.playPickup();
      ctx.toast('手电筒电量 +45%'); ctx.saveGame();
    }
  });
}
