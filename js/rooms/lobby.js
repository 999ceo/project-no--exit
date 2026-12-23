import * as THREE from 'three';
import { createGrittyTexture, createSignTexture, createTileTexture } from '../textures.js';

export function buildLobby(ctx) {
  const group = new THREE.Group(), colliders = [], interactables = [], lights = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#3a3b3e', 38, 4, 2), roughness: .92 });
  const floorMat = new THREE.MeshStandardMaterial({ map: createTileTexture('#242528', '#303136', 4, 4), roughness: .8 });
  const woodMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#403024', 35), roughness: .85 });
  const doorMat = new THREE.MeshStandardMaterial({ map: createGrittyTexture('#2c2420', 30, 1, 2), roughness: .78 });
  const addBox = (w,h,d,x,y,z,mat,col=true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); group.add(m); if(col) colliders.push(new THREE.Box3().setFromObject(m)); return m; };
  addBox(10,.2,10,0,-.1,0,floorMat,false); addBox(10,.2,10,0,3.6,0,wallMat,false); addBox(10,3.6,.4,0,1.8,-5,wallMat); addBox(10,3.6,.4,0,1.8,5,wallMat); addBox(.4,3.6,10,-5,1.8,0,wallMat); addBox(.4,3.6,10,5,1.8,0,wallMat);
  const pLight = new THREE.PointLight(0xdde6d5,6.5,14,1.5); pLight.position.set(0,3.25,0); group.add(pLight); lights.push({light:pLight,baseIntensity:6.5});
  addBox(3.2,1,.9,0,.5,-1.6,woodMat); const chair = addBox(.65,.9,.65,ctx.state.flags.chairMoved?1.5:-2.8,.45,1.2,woodMat);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2,.65),new THREE.MeshBasicMaterial({map:createSignTexture('入口大厅\n无尽走廊 →')})); sign.position.set(0,2.75,-4.78); group.add(sign);
  const noteMesh = addBox(.45,.04,.35,-.6,1.03,-1.6,new THREE.MeshStandardMaterial({color:0xe8dec5}),false);
  interactables.push({mesh:noteMesh,label:'查看纸条',onInteract:()=>{ctx.showNote('值班室留下的便条','所有出口都已经被封锁了。\n如果你想离开，先找到去「无尽走廊」的黄铜钥匙。\n\n别回头看大厅里的椅子……它不喜欢被盯着。'); if(!ctx.state.flags.chairMoved){ctx.state.flags.chairMoved=true;chair.position.set(1.5,.45,1.2);ctx.audio.playDistantThud(-.7);}}});
  addBox(1.1,.85,.7,-3.7,.42,-3.2,woodMat);
  if(!ctx.inventory.hasItem('corridor_key')&&!ctx.state.flags.corridorUnlocked){const keyMesh=addBox(.28,.06,.14,-3.7,.89,-3.2,new THREE.MeshStandardMaterial({color:0xd4a64a,metalness:.7,roughness:.3}),false);interactables.push({mesh:keyMesh,label:'拾取 黄铜钥匙',onInteract:()=>{ctx.inventory.addItem({id:'corridor_key',name:'黄铜钥匙',desc:'沉甸甸的旧钥匙，可以打开通往「无尽走廊」的木门。'});keyMesh.visible=false;ctx.audio.playPickup();ctx.toast('已获得：黄铜钥匙');ctx.saveGame();}});}
  const corridorDoor=addBox(1.5,2.5,.25,0,1.25,-4.82,doorMat,false); interactables.push({mesh:corridorDoor,label:'打开 无尽走廊之门',onInteract:()=>{if(ctx.state.flags.corridorUnlocked||ctx.inventory.hasItem('corridor_key')){if(!ctx.state.flags.corridorUnlocked){ctx.state.flags.corridorUnlocked=true;ctx.inventory.removeItem('corridor_key');ctx.toast('门锁开了');}ctx.audio.playDoorOpen();ctx.enterRoom('corridor',{x:0,z:7.5},0);}else{ctx.audio.playLocked();ctx.toast('门被锁住了，需要「黄铜钥匙」');}}});
  const finalEntry=addBox(.25,2.6,1.6,4.82,1.3,0,new THREE.MeshStandardMaterial({color:0x2f3538,metalness:.5}),false); const fSign=new THREE.Mesh(new THREE.PlaneGeometry(1.4,.48),new THREE.MeshBasicMaterial({map:createSignTexture('EXIT / 出口','#2a1212','#ff9999',48)}));fSign.rotation.y=-Math.PI/2;fSign.position.set(4.78,2.85,0);group.add(fSign);
  interactables.push({mesh:finalEntry,label:'前往 最后一扇门',onInteract:()=>{ctx.audio.playDoorOpen();ctx.enterRoom('finalDoor',{x:0,z:4},0);}});
  return {name:'入口大厅',group,colliders,interactables,lights};
}
