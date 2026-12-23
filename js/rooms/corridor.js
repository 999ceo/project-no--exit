import * as THREE from 'three';
import { createGrittyTexture, createSignTexture } from '../textures.js';
export function buildCorridor(ctx) {
 const group=new THREE.Group(),colliders=[],interactables=[],lights=[];
 const wallMat=new THREE.MeshStandardMaterial({map:createGrittyTexture('#343938',42,6,2),roughness:.9}),floorMat=new THREE.MeshStandardMaterial({map:createGrittyTexture('#202223',45,2,10),roughness:.85}),doorMat=new THREE.MeshStandardMaterial({map:createGrittyTexture('#2d3336',35,1,2),roughness:.78});
 const addBox=(w,h,d,x,y,z,mat,col=true)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);group.add(m);if(col)colliders.push(new THREE.Box3().setFromObject(m));return m;};
 addBox(4.2,.2,20,0,-.1,0,floorMat,false);addBox(4.2,.2,20,0,3.3,0,wallMat,false);addBox(.4,3.3,20,-2.1,1.65,0,wallMat);addBox(.4,3.3,20,2.1,1.65,0,wallMat);addBox(4.2,3.3,.4,0,1.65,-10,wallMat);addBox(4.2,3.3,.4,0,1.65,10,wallMat);
 [-6,0,6].forEach((z,idx)=>{const pl=new THREE.PointLight(idx===1?0x99ccaa:0xd5e0d5,idx===1?4.2:5,9,1.6);pl.position.set(0,3,z);group.add(pl);lights.push({light:pl,baseIntensity:idx===1?4.2:5});});
 const creepySign=new THREE.Mesh(new THREE.PlaneGeometry(2.2,.7),new THREE.MeshBasicMaterial({map:createSignTexture('不要回头\n3 → 0417','#1a1a1a','#b33939',48)}));creepySign.rotation.y=Math.PI/2;creepySign.position.set(-1.88,1.8,-1.5);group.add(creepySign);
 const backDoor=addBox(1.5,2.4,.25,0,1.2,9.8,doorMat,false);interactables.push({mesh:backDoor,label:'返回 入口大厅',onInteract:()=>{ctx.audio.playDoorOpen();ctx.enterRoom('lobby',{x:0,z:-3.2},Math.PI);}});
 const wardDoor=addBox(.25,2.4,1.5,-1.9,1.2,-5,doorMat,false);const wSign=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.45),new THREE.MeshBasicMaterial({map:createSignTexture('废弃病房','#1f2622','#c8e0cc',48)}));wSign.rotation.y=Math.PI/2;wSign.position.set(-1.86,2.7,-5);group.add(wSign);
 interactables.push({mesh:wardDoor,label:'进入 废弃病房',onInteract:()=>{if(ctx.state.flags.wardUnlocked){ctx.audio.playDoorOpen();ctx.enterRoom('ward',{x:3.5,z:0},Math.PI/2);return;}ctx.openKeypad('废弃病房门锁','0417',()=>{ctx.state.flags.wardUnlocked=true;ctx.audio.playDoorOpen();ctx.horror.triggerGlitch(.2);ctx.toast('密码正确，病房门已解锁');ctx.saveGame();ctx.enterRoom('ward',{x:3.5,z:0},Math.PI/2);});}});
 const basementDoor=addBox(1.5,2.4,.25,0,1.2,-9.8,new THREE.MeshStandardMaterial({color:0x3b2c26,roughness:.9}),false);const bSign=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.48),new THREE.MeshBasicMaterial({map:createSignTexture('地下室 / 禁用','#241a16','#e0b090',44)}));bSign.position.set(0,2.75,-9.75);group.add(bSign);
 interactables.push({mesh:basementDoor,label:'进入 地下室',onInteract:()=>{if(ctx.state.flags.basementUnlocked||ctx.inventory.hasItem('basement_key')){if(!ctx.state.flags.basementUnlocked){ctx.state.flags.basementUnlocked=true;ctx.inventory.removeItem('basement_key');ctx.toast('地下室铁门已打开');}ctx.audio.playDoorOpen();ctx.enterRoom('basement',{x:0,z:4.5},0);}else{ctx.audio.playLocked();ctx.toast('铁门上挂着重锁，需要「地下室钥匙」');}}});
 return {name:'无尽走廊',group,colliders,interactables,lights};
}
